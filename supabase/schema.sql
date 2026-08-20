-- Caixa — schema legado (referência)
-- Fonte de verdade: backend/prisma/schema.prisma + migrations
-- Use `npm run db:migrate` no backend em vez de rodar este arquivo manualmente.

create extension if not exists "pgcrypto";

create type context_type as enum ('pessoal', 'empresa');
create type expense_type as enum ('fixa', 'variavel');
create type payment_method as enum ('dinheiro', 'debito', 'cartao', 'pix');
create type job_type as enum ('projeto', 'hora_avulsa', 'recorrente');
create type job_status as enum ('pago', 'parcial', 'pendente', 'ativo');

-- RENDA (salário pessoal ou receita avulsa da empresa)
create table income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  context context_type not null,
  description text not null,
  amount numeric(12,2) not null,
  received_at date not null,
  is_recurring boolean default false,
  created_at timestamptz default now()
);

-- CATEGORIAS
create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  context context_type not null,
  name text not null,
  icon text
);

-- CARTÕES DE CRÉDITO
create table credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  context context_type not null,
  name text not null,
  closing_day int not null,
  due_day int not null,
  limit_amount numeric(12,2)
);

-- GASTOS (pessoais e de infra da empresa)
create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  context context_type not null,
  description text not null,
  amount numeric(12,2) not null,
  expense_date date not null,
  type expense_type not null,
  category_id uuid references categories,
  payment_method payment_method not null,
  credit_card_id uuid references credit_cards,
  installment_current int,
  installment_total int,
  is_recurring boolean default false,
  created_at timestamptz default now()
);

-- CLIENTES (empresa)
create table clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  contact text,
  started_at date default now()
);

-- TRABALHOS (vinculados a um cliente)
create table client_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  client_id uuid references clients not null,
  title text not null,
  type job_type not null,          -- projeto / hora_avulsa / recorrente
  amount numeric(12,2) not null,   -- valor total (ou valor mensal, se recorrente)
  status job_status not null,
  installment_current int,
  installment_total int,
  started_at date default now()
);

-- PAGAMENTOS (histórico de recebimentos de um trabalho, inclusive parcelas e recorrências mês a mês)
create table job_payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references client_jobs not null,
  amount numeric(12,2) not null,
  paid_at date,
  due_date date not null,
  status job_status not null
);

-- Índices úteis para os filtros por usuário/contexto/data usados nos dashboards
create index idx_income_user_context on income (user_id, context, received_at);
create index idx_expenses_user_context on expenses (user_id, context, expense_date);
create index idx_categories_user_context on categories (user_id, context);
create index idx_credit_cards_user_context on credit_cards (user_id, context);
create index idx_clients_user on clients (user_id);
create index idx_client_jobs_user_client on client_jobs (user_id, client_id);
create index idx_job_payments_job on job_payments (job_id);
