import React, { useEffect, useState } from 'react';
import { FinancialTransaction, FinancialTransactionType } from '../../types';
import {
  EXTRA_EXPENSE_CATEGORIES,
  EXTRA_INCOME_CATEGORIES,
  financialService,
} from '../../services/financialService';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useToast } from '../common/Toast';
import { ArrowDownLeft, ArrowUpRight, Save } from 'lucide-react';

interface FinancialTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: FinancialTransactionType;
  editingTransaction?: FinancialTransaction | null;
  onSaved: () => void;
}

const PAYMENT_METHODS = [
  'Pix',
  'Conta / Rendimento',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
  'Transferência',
  'Boleto',
  'Outros',
];

export const FinancialTransactionModal: React.FC<FinancialTransactionModalProps> = ({
  isOpen,
  onClose,
  defaultType = 'SAIDA',
  editingTransaction = null,
  onSaved,
}) => {
  const { success, error } = useToast();

  const [type, setType] = useState<FinancialTransactionType>(defaultType);
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<string>('Pix');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTransaction) {
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setDescription(editingTransaction.description);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date.slice(0, 10));
      setPaymentMethod(editingTransaction.paymentMethod || 'Pix');
      setNotes(editingTransaction.notes || '');
    } else {
      setType(defaultType);
      const cats = defaultType === 'ENTRADA' ? EXTRA_INCOME_CATEGORIES : EXTRA_EXPENSE_CATEGORIES;
      setCategory(cats[0]);
      setDescription('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setPaymentMethod(defaultType === 'ENTRADA' ? 'Conta / Rendimento' : 'Pix');
      setNotes('');
    }
  }, [isOpen, defaultType, editingTransaction]);

  const categories =
    type === 'ENTRADA' ? EXTRA_INCOME_CATEGORIES : EXTRA_EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: FinancialTransactionType) => {
    setType(nextType);
    const nextCats =
      nextType === 'ENTRADA' ? EXTRA_INCOME_CATEGORIES : EXTRA_EXPENSE_CATEGORIES;
    if (!nextCats.includes(category as any)) {
      setCategory(nextCats[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedAmount = parseFloat(amount.replace(',', '.'));
    if (!description.trim()) {
      error('Informe uma descrição para o lançamento.');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      error('Informe um valor válido maior que zero.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingTransaction) {
        await financialService.updateTransaction(editingTransaction.id, {
          type,
          category,
          description: description.trim(),
          amount: parsedAmount,
          date,
          paymentMethod,
          notes: notes.trim() || null,
        });
        success('Lançamento financeiro atualizado!');
      } else {
        await financialService.createTransaction({
          type,
          category,
          description: description.trim(),
          amount: parsedAmount,
          date,
          paymentMethod,
          notes: notes.trim() || null,
        });
        success(
          type === 'ENTRADA'
            ? 'Entrada extra registrada com sucesso!'
            : 'Saída / despesa registrada com sucesso!'
        );
      }
      onSaved();
      onClose();
    } catch (err: any) {
      error(err.message || 'Erro ao salvar lançamento.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingTransaction
          ? 'Editar Lançamento Financeiro'
          : type === 'ENTRADA'
            ? 'Nova Entrada Extra'
            : 'Nova Saída / Despesa Extra'
      }
      description="Registre movimentações financeiras que não são vendas diretas de produtos (ex: cartões de divulgação, embalagens, rendimento em conta)."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tipo de Lançamento */}
        <div>
          <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1.5">
            Tipo de Movimentação *
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleTypeChange('ENTRADA')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                type === 'ENTRADA'
                  ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-300 shadow-sm'
                  : 'bg-trigon-950 border-trigon-800 text-trigon-400 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Entrada Extra</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('SAIDA')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                type === 'SAIDA'
                  ? 'bg-crimson-950/90 border-crimson-500/70 text-crimson-300 shadow-sm'
                  : 'bg-trigon-950 border-trigon-800 text-trigon-400 hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Saída / Despesa</span>
            </button>
          </div>
        </div>

        {/* Descrição */}
        <div>
          <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
            Descrição *
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              type === 'ENTRADA'
                ? 'Ex: Rendimento CDI conta Mercado Pago, cashback...'
                : 'Ex: Cartões de divulgação, sleeves/toploaders, frete...'
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm focus:outline-none focus:border-crimson-500 placeholder:text-trigon-600"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Categoria */}
          <div>
            <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
              Categoria *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm focus:outline-none focus:border-crimson-500"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Valor */}
          <div>
            <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
              Valor (R$) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm font-mono focus:outline-none focus:border-crimson-500"
              required
            />
          </div>

          {/* Data */}
          <div>
            <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
              Data *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm focus:outline-none focus:border-crimson-500"
              required
            />
          </div>

          {/* Forma de Pagamento / Conta */}
          <div>
            <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
              Meio / Conta
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm focus:outline-none focus:border-crimson-500"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-xs font-semibold uppercase text-trigon-300 mb-1">
            Observações <span className="text-trigon-500 font-normal">(opcional)</span>
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes adicionais, fornecedor, comprovante..."
            className="w-full px-3.5 py-2 rounded-xl bg-trigon-950 border border-trigon-750 text-white text-sm focus:outline-none focus:border-crimson-500 placeholder:text-trigon-600 resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-trigon-850">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={submitting}
            icon={<Save className="w-4 h-4" />}
          >
            {editingTransaction ? 'Salvar Alterações' : 'Registrar Lançamento'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
