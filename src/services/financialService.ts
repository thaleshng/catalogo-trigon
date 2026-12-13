import {
  FinancialTransaction,
  FinancialTransactionType,
  Product,
  StockMovement,
  TcgAuctionItem,
} from '../types';
import { supabase } from '../lib/supabase';
import { generateId } from '../utils/idGenerator';
import { productService } from './productService';
import { stockService } from './stockService';

const LOCAL_FINANCIAL_TX_KEY = 'trigon_financial_transactions_v1';
const LOCAL_AUCTION_ITEMS_KEY = 'trigon_tcg_auction_items_v1';

export const EXTRA_INCOME_CATEGORIES = [
  'Rendimento / Juros',
  'Aporte / Investimento',
  'Cashback / Reembolso',
  'Serviços / Parcerias',
  'Venda Avulsa',
  'Outros',
] as const;

export const EXTRA_EXPENSE_CATEGORIES = [
  'Divulgação / Marketing',
  'Embalagens / Suprimentos',
  'Frete / Correios',
  'Taxas / Maquininha',
  'Equipamentos / Software',
  'Eventos / Feiras',
  'Compra de Estoque Extra',
  'Outros',
] as const;

export type FinancialPeriodFilter =
  | 'ALL'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'LAST_30_DAYS'
  | 'THIS_YEAR';

export interface FinancialCategoryBreakdown {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface ConsolidatedFinancialSummary {
  // Vendas de Produtos (Catálogo)
  productSalesRevenue: number;
  productSalesCost: number;
  productSalesProfit: number;
  productSalesCount: number;
  productSalesUnits: number;
  productSalesWithCostCount: number;

  // Leilões TCG
  auctionPaidRevenue: number;
  auctionPaidCost: number;
  auctionPaidProfit: number;
  auctionPendingRevenue: number;
  auctionPaidItemsCount: number;
  auctionPendingItemsCount: number;

  // Entradas e Saídas Extras (não-produto)
  extraIncomeTotal: number;
  extraIncomeCount: number;
  extraExpenseTotal: number;
  extraExpenseCount: number;
  extraIncomeByCategory: FinancialCategoryBreakdown[];
  extraExpenseByCategory: FinancialCategoryBreakdown[];

  // Consolidado Realizado (Caixa)
  totalRealizedInflows: number; // Produtos + Leilões Pagos + Entradas Extras
  totalRealizedOutflows: number; // CMV Produtos + CMV Leilões Pagos + Saídas Extras
  netProfit: number;
  netMargin: number;

  // Patrimônio em Estoque de Produtos
  inventorySaleValue: number;
  inventoryCostValue: number;
  productsWithCostCount: number;
  totalProductsCount: number;

  // Listas filtradas no período
  transactions: FinancialTransaction[];
}

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

function readLocal<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[financialService] Falha ao persistir em ${key}:`, err);
  }
}

function mapTransactionRow(row: any): FinancialTransaction {
  return {
    id: row.id,
    type: row.type as FinancialTransactionType,
    category: row.category || 'Outros',
    description: row.description || '',
    amount: Number(row.amount) || 0,
    date: row.transaction_date || row.date || new Date().toISOString().slice(0, 10),
    paymentMethod: row.payment_method || null,
    notes: row.notes || null,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function parseDateToTimestamp(dateStr: string): number {
  if (!dateStr) return 0;
  // Trata YYYY-MM-DD como data local (meio-dia) para evitar deslocamento de fuso
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0).getTime();
  }
  const ts = new Date(dateStr).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function matchesPeriod(dateStr: string, period: FinancialPeriodFilter, customMonth?: string): boolean {
  if (customMonth && /^\d{4}-\d{2}$/.test(customMonth)) {
    const ts = parseDateToTimestamp(dateStr);
    if (!ts) return false;
    const d = new Date(ts);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return ym === customMonth;
  }

  if (period === 'ALL') return true;

  const ts = parseDateToTimestamp(dateStr);
  if (!ts) return false;
  const date = new Date(ts);
  const now = new Date();

  if (period === 'THIS_MONTH') {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  if (period === 'LAST_MONTH') {
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return (
      date.getFullYear() === lastMonth.getFullYear() &&
      date.getMonth() === lastMonth.getMonth()
    );
  }

  if (period === 'LAST_30_DAYS') {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);
    return ts >= thirtyDaysAgo.getTime();
  }

  if (period === 'THIS_YEAR') {
    return date.getFullYear() === now.getFullYear();
  }

  return true;
}

function buildCategoryBreakdown(items: FinancialTransaction[]): FinancialCategoryBreakdown[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const item of items) {
    const cat = item.category || 'Outros';
    const current = map.get(cat) || { amount: 0, count: 0 };
    current.amount += item.amount;
    current.count += 1;
    map.set(cat, current);
    total += item.amount;
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      amount: data.amount,
      count: data.count,
      percentage: total > 0 ? (data.amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export const financialService = {
  /**
   * Lista todos os lançamentos financeiros extras (entradas e saídas)
   */
  async getTransactions(): Promise<FinancialTransaction[]> {
    const { data, error } = await supabase
      .from('financial_transactions')
      .select('*')
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error && isMissingTableError(error)) {
      const local = readLocal<FinancialTransaction[]>(LOCAL_FINANCIAL_TX_KEY, []);
      return [...local].sort(
        (a, b) =>
          parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date) ||
          b.createdAt.localeCompare(a.createdAt)
      );
    }

    if (error) {
      console.error('[financialService] Erro ao buscar lançamentos:', error);
      throw new Error(error.message || 'Erro ao carregar lançamentos financeiros.');
    }

    return (data || []).map(mapTransactionRow);
  },

  /**
   * Cria um novo lançamento financeiro extra (entrada ou saída)
   */
  async createTransaction(input: {
    type: FinancialTransactionType;
    category: string;
    description: string;
    amount: number;
    date: string;
    paymentMethod?: string | null;
    notes?: string | null;
  }): Promise<FinancialTransaction> {
    const now = new Date().toISOString();
    const payload = {
      type: input.type,
      category: input.category.trim() || 'Outros',
      description: input.description.trim(),
      amount: Math.max(0, Number(input.amount) || 0),
      transaction_date: input.date || now.slice(0, 10),
      payment_method: input.paymentMethod?.trim() || null,
      notes: input.notes?.trim() || null,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from('financial_transactions')
      .insert(payload)
      .select('*')
      .single();

    if (error && isMissingTableError(error)) {
      const local = readLocal<FinancialTransaction[]>(LOCAL_FINANCIAL_TX_KEY, []);
      const created: FinancialTransaction = {
        id: generateId('fin'),
        type: payload.type,
        category: payload.category,
        description: payload.description,
        amount: payload.amount,
        date: payload.transaction_date,
        paymentMethod: payload.payment_method,
        notes: payload.notes,
        createdAt: now,
        updatedAt: now,
      };
      local.unshift(created);
      writeLocal(LOCAL_FINANCIAL_TX_KEY, local);
      return created;
    }

    if (error) {
      throw new Error(error.message || 'Erro ao salvar lançamento financeiro.');
    }

    return mapTransactionRow(data);
  },

  /**
   * Atualiza um lançamento financeiro extra existente
   */
  async updateTransaction(
    id: string,
    updates: {
      type?: FinancialTransactionType;
      category?: string;
      description?: string;
      amount?: number;
      date?: string;
      paymentMethod?: string | null;
      notes?: string | null;
    }
  ): Promise<FinancialTransaction> {
    const now = new Date().toISOString();
    const payload: Record<string, any> = { updated_at: now };

    if (updates.type !== undefined) payload.type = updates.type;
    if (updates.category !== undefined) payload.category = updates.category.trim() || 'Outros';
    if (updates.description !== undefined) payload.description = updates.description.trim();
    if (updates.amount !== undefined) payload.amount = Math.max(0, Number(updates.amount) || 0);
    if (updates.date !== undefined) payload.transaction_date = updates.date;
    if (updates.paymentMethod !== undefined)
      payload.payment_method = updates.paymentMethod?.trim() || null;
    if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null;

    const { data, error } = await supabase
      .from('financial_transactions')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error && isMissingTableError(error)) {
      const local = readLocal<FinancialTransaction[]>(LOCAL_FINANCIAL_TX_KEY, []);
      const found = local.find((t) => t.id === id);
      if (found) {
        if (updates.type !== undefined) found.type = updates.type;
        if (updates.category !== undefined) found.category = payload.category;
        if (updates.description !== undefined) found.description = payload.description;
        if (updates.amount !== undefined) found.amount = payload.amount;
        if (updates.date !== undefined) found.date = payload.transaction_date;
        if (updates.paymentMethod !== undefined) found.paymentMethod = payload.payment_method;
        if (updates.notes !== undefined) found.notes = payload.notes;
        found.updatedAt = now;
        writeLocal(LOCAL_FINANCIAL_TX_KEY, local);
        return found;
      }
      throw new Error('Lançamento não encontrado.');
    }

    if (error) {
      throw new Error(error.message || 'Erro ao atualizar lançamento financeiro.');
    }

    return mapTransactionRow(data);
  },

  /**
   * Exclui um lançamento financeiro extra
   */
  async deleteTransaction(id: string): Promise<void> {
    const { error } = await supabase
      .from('financial_transactions')
      .delete()
      .eq('id', id);

    if (error && isMissingTableError(error)) {
      const local = readLocal<FinancialTransaction[]>(LOCAL_FINANCIAL_TX_KEY, []);
      writeLocal(
        LOCAL_FINANCIAL_TX_KEY,
        local.filter((t) => t.id !== id)
      );
      return;
    }

    if (error) {
      throw new Error(error.message || 'Erro ao excluir lançamento financeiro.');
    }
  },

  /**
   * Busca itens arrematados dos leilões para compor o financeiro consolidado
   */
  async getAuctionArrematadosForFinance(): Promise<
    Array<{
      id: string;
      finalPrice: number;
      initialPrice: number;
      costPrice: number;
      isFreebie: boolean;
      paymentStatus: string;
      date: string;
    }>
  > {
    const { data, error } = await supabase
      .from('tcg_auction_items')
      .select('id, final_price, initial_price, cost_price, is_freebie, payment_status, updated_at, created_at, tcg_auctions(end_date)')
      .eq('status', 'ARREMATADO');

    if (error && isMissingTableError(error)) {
      const local = readLocal<TcgAuctionItem[]>(LOCAL_AUCTION_ITEMS_KEY, []);
      return local
        .filter((i) => i.status === 'ARREMATADO')
        .map((i) => ({
          id: i.id,
          finalPrice: Number(i.finalPrice || 0),
          initialPrice: Number(i.initialPrice || 0),
          costPrice: Number(i.costPrice || 0),
          isFreebie: Boolean(i.isFreebie),
          paymentStatus: i.paymentStatus,
          date: i.updatedAt || i.createdAt,
        }));
    }

    if (error) {
      console.warn('[financialService] Falha ao carregar arremates de leilões:', error);
      return [];
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      finalPrice: Number(row.final_price || 0),
      initialPrice: Number(row.initial_price || 0),
      costPrice: Number(row.cost_price || 0),
      isFreebie: Boolean(row.is_freebie),
      paymentStatus: row.payment_status || 'PENDENTE',
      date: row.tcg_auctions?.end_date || row.updated_at || row.created_at,
    }));
  },

  /**
   * Consolida todo o financeiro da loja (Produtos + Leilões + Entradas/Saídas Extras)
   */
  async getConsolidatedSummary(
    period: FinancialPeriodFilter = 'ALL',
    customMonth?: string
  ): Promise<ConsolidatedFinancialSummary> {
    const [products, movements, auctionItems, allTransactions] = await Promise.all([
      productService.getProducts(),
      stockService.getMovements(),
      this.getAuctionArrematadosForFinance(),
      this.getTransactions(),
    ]);

    return this.computeSummary({
      products,
      movements,
      auctionItems,
      allTransactions,
      period,
      customMonth,
    });
  },

  computeSummary(params: {
    products: Product[];
    movements: StockMovement[];
    auctionItems: Array<{
      id: string;
      finalPrice: number;
      initialPrice: number;
      costPrice: number;
      isFreebie: boolean;
      paymentStatus: string;
      date: string;
    }>;
    allTransactions: FinancialTransaction[];
    period: FinancialPeriodFilter;
    customMonth?: string;
  }): ConsolidatedFinancialSummary {
    const { products, movements, auctionItems, allTransactions, period, customMonth } = params;

    const productMap = new Map<string, Product>(products.map((p) => [p.id, p]));

    // 1. Vendas de Produtos (Catálogo)
    const saleMovements = movements.filter(
      (m) =>
        m.type === 'SAIDA' &&
        m.totalValue !== undefined &&
        matchesPeriod(m.date, period, customMonth)
    );

    let productSalesRevenue = 0;
    let productSalesCost = 0;
    let productSalesUnits = 0;
    let productSalesWithCostCount = 0;

    for (const sale of saleMovements) {
      const qty = Number(sale.quantity) || 0;
      productSalesRevenue += Number(sale.totalValue) || 0;
      productSalesUnits += qty;

      const prod = productMap.get(sale.productId);
      if (prod && prod.costPrice !== null && prod.costPrice !== undefined) {
        productSalesCost += Number(prod.costPrice) * qty;
        productSalesWithCostCount++;
      }
    }
    const productSalesProfit = productSalesRevenue - productSalesCost;

    // 2. Leilões TCG
    const filteredAuctionItems = auctionItems.filter((item) =>
      matchesPeriod(item.date, period, customMonth)
    );

    let auctionPaidRevenue = 0;
    let auctionPaidCost = 0;
    let auctionPendingRevenue = 0;
    let auctionPaidItemsCount = 0;
    let auctionPendingItemsCount = 0;

    for (const item of filteredAuctionItems) {
      const saleValue = item.isFreebie ? 0 : item.finalPrice || item.initialPrice;
      if (item.paymentStatus === 'PAGO') {
        auctionPaidRevenue += saleValue;
        auctionPaidCost += item.costPrice;
        auctionPaidItemsCount++;
      } else {
        auctionPendingRevenue += saleValue;
        auctionPendingItemsCount++;
      }
    }
    const auctionPaidProfit = auctionPaidRevenue - auctionPaidCost;

    // 3. Lançamentos Extras (Entradas e Saídas não-produto)
    const filteredTransactions = allTransactions.filter((tx) =>
      matchesPeriod(tx.date, period, customMonth)
    );

    const extraIncomes = filteredTransactions.filter((tx) => tx.type === 'ENTRADA');
    const extraExpenses = filteredTransactions.filter((tx) => tx.type === 'SAIDA');

    const extraIncomeTotal = extraIncomes.reduce((acc, tx) => acc + tx.amount, 0);
    const extraExpenseTotal = extraExpenses.reduce((acc, tx) => acc + tx.amount, 0);

    // 4. Consolidado Geral Realizado
    const totalRealizedInflows = productSalesRevenue + auctionPaidRevenue + extraIncomeTotal;
    const totalRealizedOutflows = productSalesCost + auctionPaidCost + extraExpenseTotal;
    const netProfit = totalRealizedInflows - totalRealizedOutflows;
    const netMargin =
      totalRealizedInflows > 0 ? (netProfit / totalRealizedInflows) * 100 : 0;

    // 5. Patrimônio em Estoque de Produtos
    let inventorySaleValue = 0;
    let inventoryCostValue = 0;
    let productsWithCostCount = 0;

    for (const p of products) {
      const qty = Number(p.stockQuantity) || 0;
      inventorySaleValue += (Number(p.price) || 0) * qty;
      if (p.costPrice !== null && p.costPrice !== undefined) {
        productsWithCostCount++;
        inventoryCostValue += Number(p.costPrice) * qty;
      }
    }

    return {
      productSalesRevenue,
      productSalesCost,
      productSalesProfit,
      productSalesCount: saleMovements.length,
      productSalesUnits,
      productSalesWithCostCount,

      auctionPaidRevenue,
      auctionPaidCost,
      auctionPaidProfit,
      auctionPendingRevenue,
      auctionPaidItemsCount,
      auctionPendingItemsCount,

      extraIncomeTotal,
      extraIncomeCount: extraIncomes.length,
      extraExpenseTotal,
      extraExpenseCount: extraExpenses.length,
      extraIncomeByCategory: buildCategoryBreakdown(extraIncomes),
      extraExpenseByCategory: buildCategoryBreakdown(extraExpenses),

      totalRealizedInflows,
      totalRealizedOutflows,
      netProfit,
      netMargin,

      inventorySaleValue,
      inventoryCostValue,
      productsWithCostCount,
      totalProductsCount: products.length,

      transactions: filteredTransactions,
    };
  },
};
