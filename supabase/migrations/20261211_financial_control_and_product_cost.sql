-- ==============================================================================
-- TRIGON TCG — Migration Não-Destrutiva: Custo de Produtos & Controle Financeiro
-- Data: 2026-12-11
-- Objetivo:
--   1. Adicionar coluna opcional cost_price na tabela products
--   2. Criar tabela financial_transactions para entradas e saídas extras
-- ==============================================================================

-- 1. Custo opcional nos produtos do catálogo
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS cost_price numeric(12, 2) NULL;

-- 2. Tabela de Lançamentos Financeiros Extras (Entradas e Saídas não-produto)
CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('ENTRADA', 'SAIDA')),
  category text NOT NULL DEFAULT 'OUTROS',
  description text NOT NULL,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  transaction_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_type
  ON public.financial_transactions(type);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_date
  ON public.financial_transactions(transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_category
  ON public.financial_transactions(category);

-- 3. Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION public.handle_financial_transactions_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_financial_transactions_updated_at ON public.financial_transactions;
CREATE TRIGGER trigger_financial_transactions_updated_at
  BEFORE UPDATE ON public.financial_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_financial_transactions_updated_at();

-- 4. Permissões Row Level Security (RLS)
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE tablename = 'financial_transactions'
      AND policyname = 'Public and authenticated full access on financial_transactions'
  ) THEN
    CREATE POLICY "Public and authenticated full access on financial_transactions"
      ON public.financial_transactions
      FOR ALL
      TO public
      USING (true)
      WITH CHECK (true);
  END IF;
END
$$;
