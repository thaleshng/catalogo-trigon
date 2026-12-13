import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FinancialTransaction, FinancialTransactionType } from '../../types';
import {
  ConsolidatedFinancialSummary,
  FinancialPeriodFilter,
  financialService,
} from '../../services/financialService';
import { formatCurrency } from '../../utils/formatters';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../common/Toast';
import { FinancialTransactionModal } from './FinancialTransactionModal';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Clock,
  DollarSign,
  Edit2,
  Gavel,
  Package,
  PiggyBank,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';

interface FinancialDashboardSectionProps {
  summary: ConsolidatedFinancialSummary;
  period: FinancialPeriodFilter;
  customMonth: string;
  onPeriodChange: (period: FinancialPeriodFilter) => void;
  onCustomMonthChange: (month: string) => void;
  onRefresh: () => void;
}

const PERIOD_OPTIONS: { value: FinancialPeriodFilter; label: string }[] = [
  { value: 'ALL', label: 'Todo o Período' },
  { value: 'THIS_MONTH', label: 'Este Mês' },
  { value: 'LAST_MONTH', label: 'Mês Anterior' },
  { value: 'LAST_30_DAYS', label: 'Últimos 30 dias' },
  { value: 'THIS_YEAR', label: 'Este Ano' },
];

function formatDateBr(dateStr: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

export const FinancialDashboardSection: React.FC<FinancialDashboardSectionProps> = ({
  summary,
  period,
  customMonth,
  onPeriodChange,
  onCustomMonthChange,
  onRefresh,
}) => {
  const { success, error } = useToast();

  // Modal de criação / edição de lançamento extra
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<FinancialTransactionType>('SAIDA');
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);

  // Confirmação de exclusão
  const [deleteTarget, setDeleteTarget] = useState<FinancialTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Filtros da tabela de lançamentos extras
  const [txTypeFilter, setTxTypeFilter] = useState<'ALL' | 'ENTRADA' | 'SAIDA'>('ALL');
  const [txSearch, setTxSearch] = useState('');

  const handleOpenNewTx = (type: FinancialTransactionType) => {
    setEditingTx(null);
    setTxDefaultType(type);
    setIsTxModalOpen(true);
  };

  const handleEditTx = (tx: FinancialTransaction) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setIsTxModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await financialService.deleteTransaction(deleteTarget.id);
      success('Lançamento excluído com sucesso.');
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      error(err.message || 'Erro ao excluir lançamento.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = txSearch.toLowerCase().trim();
    return summary.transactions.filter((tx) => {
      if (txTypeFilter !== 'ALL' && tx.type !== txTypeFilter) return false;
      if (q) {
        const matchDesc = tx.description.toLowerCase().includes(q);
        const matchCat = tx.category.toLowerCase().includes(q);
        const matchNotes = (tx.notes || '').toLowerCase().includes(q);
        const matchPay = (tx.paymentMethod || '').toLowerCase().includes(q);
        if (!matchDesc && !matchCat && !matchNotes && !matchPay) return false;
      }
      return true;
    });
  }, [summary.transactions, txTypeFilter, txSearch]);

  // Percentuais para as barras de composição
  const inflowBase = Math.max(summary.totalRealizedInflows, 0.01);
  const prodInPct = (summary.productSalesRevenue / inflowBase) * 100;
  const aucInPct = (summary.auctionPaidRevenue / inflowBase) * 100;
  const extraInPct = (summary.extraIncomeTotal / inflowBase) * 100;

  const outflowBase = Math.max(summary.totalRealizedOutflows, 0.01);
  const prodCostPct = (summary.productSalesCost / outflowBase) * 100;
  const aucCostPct = (summary.auctionPaidCost / outflowBase) * 100;
  const extraOutPct = (summary.extraExpenseTotal / outflowBase) * 100;

  return (
    <div className="space-y-6">
      {/* Barra de Filtro de Período + Ações Rápidas de Lançamentos Extras */}
      <div className="p-4 rounded-2xl bg-trigon-900 border border-trigon-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-trigon-400 mr-1">
            <Calendar className="w-4 h-4 text-crimson-400" />
            <span>Período:</span>
          </div>
          {PERIOD_OPTIONS.map((opt) => {
            const isActive = !customMonth && period === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onCustomMonthChange('');
                  onPeriodChange(opt.value);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                  isActive
                    ? 'bg-crimson-600 text-white border-crimson-500 shadow-sm'
                    : 'bg-trigon-950 text-trigon-300 border-trigon-800 hover:text-white hover:border-trigon-700'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          <input
            type="month"
            value={customMonth}
            onChange={(e) => onCustomMonthChange(e.target.value)}
            title="Filtrar por mês específico"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-mono border focus:outline-none transition-colors ${
              customMonth
                ? 'bg-crimson-950/60 border-crimson-500 text-white'
                : 'bg-trigon-950 border-trigon-800 text-trigon-300'
            }`}
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleOpenNewTx('ENTRADA')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition-all"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>+ Entrada Extra</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNewTx('SAIDA')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-crimson-950/80 hover:bg-crimson-900/80 border border-crimson-500/40 text-xs font-bold text-crimson-300 transition-all"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>+ Saída / Despesa</span>
          </button>
        </div>
      </div>

      {/* 1. KPIs Financeiros Consolidados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total de Entradas Realizadas */}
        <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase font-bold tracking-wider text-emerald-400">
              Entradas Realizadas
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-950/70 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-2xl font-black text-emerald-400">
            {formatCurrency(summary.totalRealizedInflows)}
          </p>
          <div className="text-[11px] text-trigon-400 space-y-0.5 pt-1 border-t border-trigon-850">
            <div className="flex justify-between">
              <span>Produtos ({summary.productSalesUnits} un.):</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.productSalesRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Leilões pagos ({summary.auctionPaidItemsCount}):</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.auctionPaidRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Entradas extras ({summary.extraIncomeCount}):</span>
              <span className="font-mono text-emerald-300">
                {formatCurrency(summary.extraIncomeTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Total de Custos & Saídas */}
        <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase font-bold tracking-wider text-crimson-400">
              Custos & Saídas
            </span>
            <div className="w-9 h-9 rounded-xl bg-crimson-950/70 border border-crimson-500/30 flex items-center justify-center text-crimson-400">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-2xl font-black text-crimson-400">
            {formatCurrency(summary.totalRealizedOutflows)}
          </p>
          <div className="text-[11px] text-trigon-400 space-y-0.5 pt-1 border-t border-trigon-850">
            <div className="flex justify-between">
              <span>Custo produtos (CMV):</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.productSalesCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Custo leilões pagos:</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.auctionPaidCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Saídas extras ({summary.extraExpenseCount}):</span>
              <span className="font-mono text-crimson-300">
                {formatCurrency(summary.extraExpenseTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Lucro Líquido / Resultado */}
        <div
          className={`p-5 rounded-2xl border shadow-md space-y-2 ${
            summary.netProfit >= 0
              ? 'bg-gradient-to-br from-trigon-900 via-trigon-900 to-emerald-950/30 border-emerald-500/30'
              : 'bg-gradient-to-br from-trigon-900 via-trigon-900 to-crimson-950/30 border-crimson-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase font-bold tracking-wider text-white">
              Resultado Líquido
            </span>
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                summary.netProfit >= 0
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-400'
                  : 'bg-crimson-950/70 border-crimson-500/40 text-crimson-400'
              }`}
            >
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p
              className={`font-mono text-2xl font-black ${
                summary.netProfit >= 0 ? 'text-emerald-400' : 'text-crimson-400'
              }`}
            >
              {formatCurrency(summary.netProfit)}
            </p>
            <span className="text-xs font-semibold text-trigon-300">
              ({summary.netMargin.toFixed(1)}%)
            </span>
          </div>
          <div className="text-[11px] text-trigon-400 space-y-0.5 pt-1 border-t border-trigon-850">
            <div className="flex justify-between">
              <span>Lucro produtos:</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.productSalesProfit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Lucro leilões pagos:</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.auctionPaidProfit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Saldo extras (Ent. − Saí.):</span>
              <span
                className={`font-mono ${
                  summary.extraIncomeTotal - summary.extraExpenseTotal >= 0
                    ? 'text-emerald-300'
                    : 'text-crimson-300'
                }`}
              >
                {formatCurrency(summary.extraIncomeTotal - summary.extraExpenseTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* A Receber & Patrimônio em Estoque */}
        <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase font-bold tracking-wider text-amber-400">
              A Receber & Estoque
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-950/70 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-2xl font-black text-amber-300">
            {formatCurrency(summary.auctionPendingRevenue)}
          </p>
          <div className="text-[11px] text-trigon-400 space-y-0.5 pt-1 border-t border-trigon-850">
            <div className="flex justify-between">
              <span>Leilões pendentes:</span>
              <span className="font-mono text-amber-200">
                {summary.auctionPendingItemsCount} carta(s)
              </span>
            </div>
            <div className="flex justify-between">
              <span>Estoque (venda):</span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.inventorySaleValue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Estoque (custo{' '}
                <span className="text-trigon-500">
                  {summary.productsWithCostCount}/{summary.totalProductsCount}
                </span>
                ):
              </span>
              <span className="font-mono text-trigon-200">
                {formatCurrency(summary.inventoryCostValue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Composição Visual de Fluxo + Categorias Extras */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Composição por Origem (Produtos, Leilões, Extras) */}
        <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Composição de Entradas & Saídas</span>
            </h3>
            <Link
              to="/admin/produtos"
              className="text-[11px] text-crimson-400 hover:text-crimson-300 font-semibold"
            >
              Custos nos Produtos →
            </Link>
          </div>

          {/* Barra de Entradas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-400">Origem das Entradas</span>
              <span className="font-mono font-bold text-white">
                {formatCurrency(summary.totalRealizedInflows)}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-trigon-950 border border-trigon-800 overflow-hidden flex">
              {summary.totalRealizedInflows > 0 ? (
                <>
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${prodInPct}%` }}
                    title={`Produtos: ${formatCurrency(summary.productSalesRevenue)}`}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${aucInPct}%` }}
                    title={`Leilões Pagos: ${formatCurrency(summary.auctionPaidRevenue)}`}
                  />
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${extraInPct}%` }}
                    title={`Entradas Extras: ${formatCurrency(summary.extraIncomeTotal)}`}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-trigon-850" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-trigon-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <ShoppingCart className="w-3 h-3" />
                Produtos ({prodInPct.toFixed(0)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <Gavel className="w-3 h-3" />
                Leilões ({aucInPct.toFixed(0)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <PiggyBank className="w-3 h-3" />
                Extras ({extraInPct.toFixed(0)}%)
              </span>
            </div>
          </div>

          {/* Barra de Saídas */}
          <div className="space-y-2 pt-3 border-t border-trigon-850">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-crimson-400">Destino dos Custos & Saídas</span>
              <span className="font-mono font-bold text-white">
                {formatCurrency(summary.totalRealizedOutflows)}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-trigon-950 border border-trigon-800 overflow-hidden flex">
              {summary.totalRealizedOutflows > 0 ? (
                <>
                  <div
                    className="h-full bg-indigo-400 transition-all"
                    style={{ width: `${prodCostPct}%` }}
                    title={`CMV Produtos: ${formatCurrency(summary.productSalesCost)}`}
                  />
                  <div
                    className="h-full bg-orange-400 transition-all"
                    style={{ width: `${aucCostPct}%` }}
                    title={`CMV Leilões: ${formatCurrency(summary.auctionPaidCost)}`}
                  />
                  <div
                    className="h-full bg-crimson-500 transition-all"
                    style={{ width: `${extraOutPct}%` }}
                    title={`Saídas Extras: ${formatCurrency(summary.extraExpenseTotal)}`}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-trigon-850" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-trigon-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
                <Package className="w-3 h-3" />
                CMV Produtos ({prodCostPct.toFixed(0)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-400" />
                <Gavel className="w-3 h-3" />
                CMV Leilões ({aucCostPct.toFixed(0)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-crimson-500" />
                <ArrowUpRight className="w-3 h-3" />
                Despesas Extras ({extraOutPct.toFixed(0)}%)
              </span>
            </div>
          </div>

          {summary.productSalesCount > 0 &&
            summary.productSalesWithCostCount < summary.productSalesCount && (
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200/90">
                💡 <strong>Dica:</strong> {summary.productSalesCount - summary.productSalesWithCostCount}{' '}
                venda(s) de produto neste período ainda não possuem custo cadastrado. Informe o campo opcional{' '}
                <em>Custo do Produto</em> na aba de Produtos para um cálculo exato de lucro.
              </div>
            )}
        </div>

        {/* Resumo de Movimentações Extras por Categoria */}
        <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-amber-400" />
              <span>Extras por Categoria</span>
            </h3>
            <span className="text-[11px] text-trigon-400">
              {summary.extraIncomeCount + summary.extraExpenseCount} lançamento(s)
            </span>
          </div>

          {summary.extraExpenseByCategory.length === 0 &&
          summary.extraIncomeByCategory.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs text-trigon-400">
                Nenhuma entrada ou saída extra registrada neste período.
              </p>
              <p className="text-[11px] text-trigon-500">
                Use os botões acima para lançar despesas (cartões de divulgação, embalagens, frete) ou receitas extras (rendimento da conta).
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {summary.extraExpenseByCategory.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-crimson-400">
                    Saídas / Despesas Extras
                  </p>
                  {summary.extraExpenseByCategory.slice(0, 5).map((cat) => (
                    <div key={`exp-${cat.category}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-trigon-200 truncate">
                          {cat.category}{' '}
                          <span className="text-trigon-500">({cat.count})</span>
                        </span>
                        <span className="font-mono font-semibold text-crimson-300 shrink-0">
                          {formatCurrency(cat.amount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-trigon-950 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-crimson-500/80"
                          style={{ width: `${Math.max(4, cat.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {summary.extraIncomeByCategory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-trigon-850">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Entradas Extras
                  </p>
                  {summary.extraIncomeByCategory.slice(0, 5).map((cat) => (
                    <div key={`inc-${cat.category}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-trigon-200 truncate">
                          {cat.category}{' '}
                          <span className="text-trigon-500">({cat.count})</span>
                        </span>
                        <span className="font-mono font-semibold text-emerald-300 shrink-0">
                          {formatCurrency(cat.amount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-trigon-950 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500/80"
                          style={{ width: `${Math.max(4, cat.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Extrato de Entradas & Saídas Extras */}
      <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-crimson-400" />
              <span>Lançamentos Extras (Entradas & Saídas não-produto)</span>
            </h3>
            <p className="text-xs text-trigon-400 mt-0.5">
              Controle de despesas operacionais (marketing, embalagens, fretes) e receitas extras (rendimentos, aportes).
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleOpenNewTx('SAIDA')}
            icon={<Plus className="w-4 h-4" />}
          >
            Novo Lançamento
          </Button>
        </div>

        {/* Filtros do extrato */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['ALL', 'ENTRADA', 'SAIDA'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTxTypeFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  txTypeFilter === t
                    ? t === 'ENTRADA'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/60'
                      : t === 'SAIDA'
                        ? 'bg-crimson-950 text-crimson-300 border-crimson-500/60'
                        : 'bg-trigon-800 text-white border-trigon-600'
                    : 'bg-trigon-950 text-trigon-400 border-trigon-800 hover:text-white'
                }`}
              >
                {t === 'ALL'
                  ? `Todos (${summary.transactions.length})`
                  : t === 'ENTRADA'
                    ? `Entradas (${summary.extraIncomeCount})`
                    : `Saídas (${summary.extraExpenseCount})`}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-trigon-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              placeholder="Buscar descrição, categoria..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-trigon-950 border border-trigon-800 text-white text-xs focus:outline-none focus:border-crimson-500 placeholder:text-trigon-500"
            />
          </div>
        </div>

        {/* Tabela de Lançamentos */}
        {filteredTransactions.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-trigon-950/60 border border-dashed border-trigon-800 space-y-2">
            <p className="text-sm text-trigon-400">
              Nenhum lançamento extra encontrado para os filtros selecionados.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleOpenNewTx('ENTRADA')}
                className="px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/70 transition-colors"
              >
                + Registrar Entrada Extra
              </button>
              <button
                type="button"
                onClick={() => handleOpenNewTx('SAIDA')}
                className="px-3 py-1.5 rounded-lg bg-crimson-950/70 border border-crimson-500/40 text-xs font-semibold text-crimson-300 hover:bg-crimson-900/70 transition-colors"
              >
                + Registrar Despesa
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-trigon-400 uppercase tracking-wider border-b border-trigon-800">
                  <th className="pb-2.5 pr-3 font-semibold">Data</th>
                  <th className="pb-2.5 pr-3 font-semibold">Tipo</th>
                  <th className="pb-2.5 pr-3 font-semibold">Categoria</th>
                  <th className="pb-2.5 pr-3 font-semibold">Descrição</th>
                  <th className="pb-2.5 pr-3 font-semibold">Meio</th>
                  <th className="pb-2.5 pr-3 font-semibold text-right">Valor</th>
                  <th className="pb-2.5 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-trigon-850">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-trigon-950/60 transition-colors">
                    <td className="py-3 pr-3 font-mono text-trigon-300 whitespace-nowrap">
                      {formatDateBr(tx.date)}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {tx.type === 'ENTRADA' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                          <ArrowDownLeft className="w-3 h-3" />
                          ENTRADA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-crimson-950 text-crimson-300 border border-crimson-500/40">
                          <ArrowUpRight className="w-3 h-3" />
                          SAÍDA
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-trigon-950 border border-trigon-800 text-trigon-300">
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-white">{tx.description}</div>
                      {tx.notes && (
                        <div className="text-[11px] text-trigon-500 truncate max-w-xs">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-trigon-400 whitespace-nowrap">
                      {tx.paymentMethod || '—'}
                    </td>
                    <td
                      className={`py-3 pr-3 font-mono font-bold text-right whitespace-nowrap ${
                        tx.type === 'ENTRADA' ? 'text-emerald-400' : 'text-crimson-400'
                      }`}
                    >
                      {tx.type === 'ENTRADA' ? '+' : '-'} {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditTx(tx)}
                          className="p-1.5 rounded-lg bg-trigon-950 hover:bg-trigon-800 border border-trigon-800 text-trigon-300 hover:text-white transition-colors"
                          title="Editar lançamento"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          className="p-1.5 rounded-lg bg-trigon-950 hover:bg-crimson-950/60 border border-trigon-800 hover:border-crimson-500/40 text-crimson-400 transition-colors"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Lançamento Extra */}
      <FinancialTransactionModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        defaultType={txDefaultType}
        editingTransaction={editingTx}
        onSaved={onRefresh}
      />

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Excluir Lançamento Financeiro"
        message={
          deleteTarget
            ? `Tem certeza que deseja excluir "${deleteTarget.description}" (${formatCurrency(
                deleteTarget.amount
              )})?`
            : ''
        }
        confirmText="Excluir"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
};
