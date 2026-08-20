# Caixa

Sistema de controle financeiro pessoal e empresarial (consultoria de TI), com dois contextos — Pessoal / Empresa — na mesma aplicação.

## Estrutura

```
frontend/        React (Vite) + React Router + Recharts
backend/         Node.js (Express) — regras de negócio: previsão, MRR, geração de parcelas
backend/prisma/  Schema Prisma + migrations (fonte de verdade do banco)
supabase/        policies.sql (RLS — aplicado após migrate)
```

## Setup

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (free tier serve).
2. Em **Project Settings → Database → Connection string**, copie a URI do **Session pooler** para `DATABASE_URL` no backend.
3. Em **Project Settings → API**, copie a `URL`, a `anon public key` e a `service_role key`.
4. Rode as migrations Prisma (passo 2 abaixo) — elas criam as tabelas; o script também aplica `supabase/policies.sql` (RLS).

### 2. Backend

```bash
cd backend
cp .env.example .env
# Preencha SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e DATABASE_URL (Session pooler URI)
npm install
npm run db:migrate     # prisma migrate deploy + políticas RLS (banco novo)
# Se o banco já tinha schema.sql aplicado: npm run db:baseline
npm run setup          # verifica .env, conexão e tabelas
npm run dev            # http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
# Preencha VITE_SUPABASE_URL (https://xxx.supabase.co) e VITE_SUPABASE_ANON_KEY
npm install
npm run dev            # http://localhost:5173
```

Crie uma conta na tela de login (Supabase Auth por e-mail/senha) e comece a cadastrar categorias, cartões e gastos.

## Nota sobre versão do Node

O frontend usa Vite 6, compatível com Node **18+** (incluindo 20.18 no Windows). Se você atualizar para Vite 8, será necessário Node **20.19+ ou 22.12+** (ou instalar manualmente `@rolldown/binding-win32-x64-msvc`).

## Deploy sugerido

- Frontend → Netlify ou Vercel
- Backend → Render ou Railway (free tier)
- Banco → Supabase free tier

## Ordem de desenvolvimento já coberta neste scaffold

1. ✅ Setup do projeto (Vite + React Router) e conexão com Supabase
2. ✅ Schema do banco + RLS
3. ✅ Login/cadastro (Supabase Auth)
4. ✅ CRUD de categorias e cartões
5. ✅ Cadastro de gastos + renda (contexto pessoal)
6. ✅ Dashboard pessoal com gráficos (Recharts) + previsão do próximo mês
7. ✅ Cadastro de clientes e trabalhos (contexto empresa)
8. ✅ Dashboard empresa (MRR, recebido, em aberto)
9. ✅ Módulo de previsão (1-3 meses)
10. ⏳ Polimento visual — os design tokens do brand book já estão aplicados em `frontend/src/styles`; ajustes finos de UI ficam a critério de uso real.

> Cadastro de renda (`income`) tem rotas prontas no backend (`/api/income`) mas ainda não tem tela dedicada no frontend — hoje o saldo pessoal é alimentado só por gastos. Adicionar um formulário de renda é o próximo passo natural.
