-- Script de Criação das Tabelas do GranaFácil
-- Cole este código no "SQL Editor" do seu painel Supabase e clique em "Run".

-- 1. Criação da Tabela de Usuários Públicos (Perfis)
CREATE TABLE public.users (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  nome TEXT NOT NULL,
  plano TEXT DEFAULT 'free',
  trial_expira_em TIMESTAMP WITH TIME ZONE,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ativar RLS (Segurança) para a tabela users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Políticas de Segurança da tabela users (O usuário só pode ver/editar seu próprio perfil)
CREATE POLICY "Usuários podem ver seu próprio perfil" 
  ON public.users FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Usuários podem atualizar seu próprio perfil" 
  ON public.users FOR UPDATE USING (auth.uid() = id);

-- 2. Criação da Tabela de Transações
CREATE TABLE public.transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  date DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ativar RLS para a tabela transactions
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Políticas de Segurança da tabela transactions
CREATE POLICY "Usuários podem gerenciar suas próprias transações" 
  ON public.transactions FOR ALL USING (auth.uid() = user_id);

-- 3. Trigger Automática
-- Essa função cria o perfil do usuário na tabela 'users' automaticamente assim que ele se cadastra no Supabase Auth.
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, nome, plano, trial_expira_em, ativo)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuário'),
    'free',
    NOW() + INTERVAL '7 days',
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Disparador do Trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
