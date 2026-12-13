import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DashboardStats,
  FinancialTransaction,
  Product,
  StockMovement,
} from '../../types';
import { stockService } from '../../services/stockService';
import { productService } from '../../services/productService';
import {
  FinancialPeriodFilter,
  financialService,
} from '../../services/financialService';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { RecordSaleModal } from '../../components/admin/RecordSaleModal';
import { FinancialDashboardSection } from '../../components/admin/FinancialDashboardSection';
import {
  Package,
  Layers,
  CheckCircle,
  AlertOctagon,
  TrendingUp,
  ArrowRight,
  ArrowLeftRight,
  PlusCircle,
  AlertTriangle,
  ShoppingCart,
  DollarSign,
  Wallet,
  LayoutDashboard,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'financeiro' | 'operacional'>('financeiro');

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allMovements, setAllMovements] = useState<StockMovement[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [auctionFinanceItems, setAuctionFinanceItems] = useState<
    Array<{
      id: string;
      finalPrice: number;
      initialPrice: number;
      costPrice: number;
      isFreebie: boolean;
      paymentStatus: string;
      date: string;
    }>
  >([]);
  const [extraTransactions, setExtraTransactions] = useState<FinancialTransaction[]>([]);

  const [period, setPeriod] = useState<FinancialPeriodFilter>('ALL');
  const [customMonth, setCustomMonth] = useState<string>('');

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [dashboardStats, movements, products, auctionItems, transactions] =
        await Promise.all([
          stockService.getStats(),
          stockService.getMovements(),
          productService.getProducts(),
          financialService.getAuctionArrematadosForFinance(),
          financialService.getTransactions(),
        ]);

      setStats(dashboardStats);
      setAllMovements(movements);
      setAllProducts(products);
      setAuctionFinanceItems(auctionItems);
      setExtraTransactions(transactions);
    } catch (err) {
      console.error('Erro ao carregar dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const recentMovements = useMemo(() => allMovements.slice(0, 5), [allMovements]);

  const lowStockProducts = useMemo(
    () => allProducts.filter((p) => p.stockQuantity <= 2).slice(0, 5),
    [allProducts]
  );

  const financialSummary = useMemo(
    () =>
      financialService.computeSummary({
        products: allProducts,
        movements: allMovements,
        auctionItems: auctionFinanceItems,
        allTransactions: extraTransactions,
        period,
        customMonth: customMonth || undefined,
      }),
    [allProducts, allMovements, auctionFinanceItems, extraTransactions, period, customMonth]
  );

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-trigon-900 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-trigon-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-extrabold text-white tracking-wide">
            Dashboard & Financeiro
          </h1>
          <p className="text-sm text-trigon-400 mt-1">
            Controle financeiro consolidado, custos de produtos, lançamentos extras e visão de estoque
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsSaleModalOpen(true)}
            icon={<ShoppingCart className="w-4 h-4" />}
          >
            Lançar Venda
          </Button>
          <Link to="/admin/produtos">
            <Button variant="outline" size="sm" icon={<PlusCircle className="w-4 h-4" />}>
              Novo Produto
            </Button>
          </Link>
          <Link to="/admin/colecoes">
            <Button variant="outline" size="sm" icon={<Layers className="w-4 h-4" />}>
              Nova Coleção
            </Button>
          </Link>
          <Link to="/admin/estoque">
            <Button variant="secondary" size="sm" icon={<ArrowLeftRight className="w-4 h-4" />}>
              Movimentar Estoque
            </Button>
          </Link>
        </div>
      </div>

      {/* Abas do Dashboard */}
      <div className="flex items-center gap-2 border-b border-trigon-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('financeiro')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all border ${
            activeTab === 'financeiro'
              ? 'bg-crimson-950/80 text-white border-crimson-600/60 shadow-sm'
              : 'bg-trigon-950 text-trigon-400 border-trigon-800 hover:text-white'
          }`}
        >
          <Wallet className="w-4 h-4 text-emerald-400" />
          <span>Controle Financeiro</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('operacional')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all border ${
            activeTab === 'operacional'
              ? 'bg-crimson-950/80 text-white border-crimson-600/60 shadow-sm'
              : 'bg-trigon-950 text-trigon-400 border-trigon-800 hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 text-crimson-400" />
          <span>Visão Geral & Estoque</span>
        </button>
      </div>

      {activeTab === 'financeiro' ? (
        <FinancialDashboardSection
          summary={financialSummary}
          period={period}
          customMonth={customMonth}
          onPeriodChange={setPeriod}
          onCustomMonthChange={setCustomMonth}
          onRefresh={loadDashboardData}
        />
      ) : (
        <div className="space-y-8">
          {/* Main KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {/* Total Products */}
            <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase font-semibold text-trigon-400 tracking-wider">
                  Total Produtos
                </p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {stats.totalProducts}
                </p>
                <p className="text-[11px] text-trigon-500 mt-0.5">No catálogo</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-trigon-800/80 border border-trigon-700 flex items-center justify-center text-trigon-300">
                <Package className="w-5 h-5 text-crimson-400" />
              </div>
            </div>

            {/* Available Products */}
            <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase font-semibold text-emerald-400 tracking-wider">
                  Disponíveis
                </p>
                <p className="text-2xl font-extrabold text-emerald-400 mt-1">
                  {stats.availableProducts}
                </p>
                <p className="text-[11px] text-trigon-500 mt-0.5">Em estoque</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle className="w-5 h-5" />
              </div>
            </div>

            {/* Out of Stock */}
            <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase font-semibold text-red-400 tracking-wider">
                  Esgotados
                </p>
                <p className="text-2xl font-extrabold text-red-400 mt-1">
                  {stats.outOfStockProducts}
                </p>
                <p className="text-[11px] text-trigon-500 mt-0.5">Sem estoque</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-red-950/60 border border-red-500/30 flex items-center justify-center text-red-400">
                <AlertOctagon className="w-5 h-5" />
              </div>
            </div>

            {/* Total Collections */}
            <div className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 shadow-md flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase font-semibold text-trigon-400 tracking-wider">
                  Coleções
                </p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {stats.totalCollections}
                </p>
                <p className="text-[11px] text-trigon-500 mt-0.5">Categorias ativas</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-trigon-800/80 border border-trigon-700 flex items-center justify-center text-trigon-300">
                <Layers className="w-5 h-5 text-crimson-400" />
              </div>
            </div>

            {/* Total Sales Count */}
            <Link
              to="/admin/vendas"
              className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 hover:border-amber-500/50 transition-colors shadow-md flex items-center justify-between group cursor-pointer"
            >
              <div>
                <p className="text-[11px] uppercase font-semibold text-amber-400 tracking-wider flex items-center gap-1">
                  <span>Itens Vendidos</span>
                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </p>
                <p className="text-2xl font-extrabold text-amber-400 mt-1">
                  {stats.totalSalesCount} un.
                </p>
                <p className="text-[11px] text-trigon-500 mt-0.5">Ver relatório de vendas →</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-950/60 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                <ShoppingCart className="w-5 h-5" />
              </div>
            </Link>

            {/* Total Sales Revenue */}
            <Link
              to="/admin/vendas"
              className="p-5 rounded-2xl bg-trigon-900 border border-trigon-800 hover:border-emerald-500/50 transition-colors shadow-md flex items-center justify-between group cursor-pointer"
            >
              <div>
                <p className="text-[11px] uppercase font-semibold text-emerald-400 tracking-wider flex items-center gap-1">
                  <span>Faturamento</span>
                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {formatCurrency(stats.totalRevenue)}
                </p>
                <p className="text-[11px] text-emerald-500 mt-0.5">Ver histórico detalhado →</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                <DollarSign className="w-5 h-5" />
              </div>
            </Link>
          </div>

          {/* Total Valuation Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-trigon-900 via-trigon-850 to-crimson-950/40 border border-trigon-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-crimson-950/80 border border-crimson-600/40 text-crimson-400">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs uppercase font-semibold text-trigon-400 tracking-wider">
                  Valor Total Estimado em Inventário
                </p>
                <p className="text-2xl sm:text-3xl font-black text-white mt-0.5">
                  {formatCurrency(stats.totalStockValue)}
                </p>
                {financialSummary.inventoryCostValue > 0 && (
                  <p className="text-xs text-trigon-400 mt-1">
                    Custo investido cadastrado:{' '}
                    <strong className="text-trigon-200">
                      {formatCurrency(financialSummary.inventoryCostValue)}
                    </strong>
                  </p>
                )}
              </div>
            </div>

            <Link
              to="/admin/estoque"
              className="inline-flex items-center gap-2 text-xs font-semibold text-crimson-400 hover:text-crimson-300"
            >
              <span>Gerenciar Movimentações</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Two Column Layout: Recent Movements & Low Stock Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Movements */}
            <div className="p-6 rounded-2xl bg-trigon-900 border border-trigon-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base text-white flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-crimson-400" />
                  <span>Últimas Movimentações de Estoque</span>
                </h3>
                <div className="flex items-center gap-3">
                  <Link
                    to="/admin/vendas"
                    className="text-xs text-amber-400 hover:text-amber-300 font-medium inline-flex items-center gap-1"
                  >
                    <span>Vendas</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <span className="text-trigon-700">•</span>
                  <Link
                    to="/admin/estoque"
                    className="text-xs text-crimson-400 hover:text-crimson-300"
                  >
                    Ver Todas
                  </Link>
                </div>
              </div>

              {recentMovements.length === 0 ? (
                <p className="text-sm text-trigon-500 py-4">Nenhuma movimentação registrada.</p>
              ) : (
                <div className="divide-y divide-trigon-800">
                  {recentMovements.map((mov) => (
                    <div key={mov.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate max-w-xs">
                          {mov.productName}
                        </p>
                        <p className="text-xs text-trigon-500">
                          {mov.reason} • {formatDateTime(mov.date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={mov.type === 'ENTRADA' ? 'success' : 'danger'}>
                          {mov.type === 'ENTRADA' ? `+${mov.quantity}` : `-${mov.quantity}`}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Low Stock Alerts */}
            <div className="p-6 rounded-2xl bg-trigon-900 border border-trigon-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Alertas de Estoque Baixo ou Esgotado</span>
                </h3>
                <Link
                  to="/admin/produtos"
                  className="text-xs text-crimson-400 hover:underline"
                >
                  Ver Produtos
                </Link>
              </div>

              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-emerald-400 py-4">
                  Todos os produtos possuem estoque saudável!
                </p>
              ) : (
                <div className="divide-y divide-trigon-800">
                  {lowStockProducts.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate max-w-xs">
                          {p.name}
                        </p>
                        <p className="text-xs text-trigon-500">
                          Preço: {formatCurrency(p.price)}
                        </p>
                      </div>
                      <div>
                        {p.stockQuantity === 0 ? (
                          <Badge variant="danger" size="sm" dot>
                            Esgotado
                          </Badge>
                        ) : (
                          <Badge variant="warning" size="sm" dot>
                            Restam {p.stockQuantity} un.
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Lançar Venda */}
      <RecordSaleModal
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
        products={allProducts}
        onSaleSuccess={() => {
          loadDashboardData();
        }}
      />
    </div>
  );
};
