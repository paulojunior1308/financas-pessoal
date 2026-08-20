-- Caixa — Row Level Security
-- Aplicado automaticamente após `npm run db:migrate` (pode ser reexecutado com segurança).

alter table income enable row level security;
alter table categories enable row level security;
alter table credit_cards enable row level security;
alter table expenses enable row level security;
alter table clients enable row level security;
alter table client_jobs enable row level security;
alter table job_payments enable row level security;

-- income
drop policy if exists "income_select_own" on income;
drop policy if exists "income_insert_own" on income;
drop policy if exists "income_update_own" on income;
drop policy if exists "income_delete_own" on income;
create policy "income_select_own" on income for select using (user_id = auth.uid());
create policy "income_insert_own" on income for insert with check (user_id = auth.uid());
create policy "income_update_own" on income for update using (user_id = auth.uid());
create policy "income_delete_own" on income for delete using (user_id = auth.uid());

-- categories
drop policy if exists "categories_select_own" on categories;
drop policy if exists "categories_insert_own" on categories;
drop policy if exists "categories_update_own" on categories;
drop policy if exists "categories_delete_own" on categories;
create policy "categories_select_own" on categories for select using (user_id = auth.uid());
create policy "categories_insert_own" on categories for insert with check (user_id = auth.uid());
create policy "categories_update_own" on categories for update using (user_id = auth.uid());
create policy "categories_delete_own" on categories for delete using (user_id = auth.uid());

-- credit_cards
drop policy if exists "credit_cards_select_own" on credit_cards;
drop policy if exists "credit_cards_insert_own" on credit_cards;
drop policy if exists "credit_cards_update_own" on credit_cards;
drop policy if exists "credit_cards_delete_own" on credit_cards;
create policy "credit_cards_select_own" on credit_cards for select using (user_id = auth.uid());
create policy "credit_cards_insert_own" on credit_cards for insert with check (user_id = auth.uid());
create policy "credit_cards_update_own" on credit_cards for update using (user_id = auth.uid());
create policy "credit_cards_delete_own" on credit_cards for delete using (user_id = auth.uid());

-- expenses
drop policy if exists "expenses_select_own" on expenses;
drop policy if exists "expenses_insert_own" on expenses;
drop policy if exists "expenses_update_own" on expenses;
drop policy if exists "expenses_delete_own" on expenses;
create policy "expenses_select_own" on expenses for select using (user_id = auth.uid());
create policy "expenses_insert_own" on expenses for insert with check (user_id = auth.uid());
create policy "expenses_update_own" on expenses for update using (user_id = auth.uid());
create policy "expenses_delete_own" on expenses for delete using (user_id = auth.uid());

-- clients
drop policy if exists "clients_select_own" on clients;
drop policy if exists "clients_insert_own" on clients;
drop policy if exists "clients_update_own" on clients;
drop policy if exists "clients_delete_own" on clients;
create policy "clients_select_own" on clients for select using (user_id = auth.uid());
create policy "clients_insert_own" on clients for insert with check (user_id = auth.uid());
create policy "clients_update_own" on clients for update using (user_id = auth.uid());
create policy "clients_delete_own" on clients for delete using (user_id = auth.uid());

-- client_jobs
drop policy if exists "client_jobs_select_own" on client_jobs;
drop policy if exists "client_jobs_insert_own" on client_jobs;
drop policy if exists "client_jobs_update_own" on client_jobs;
drop policy if exists "client_jobs_delete_own" on client_jobs;
create policy "client_jobs_select_own" on client_jobs for select using (user_id = auth.uid());
create policy "client_jobs_insert_own" on client_jobs for insert with check (user_id = auth.uid());
create policy "client_jobs_update_own" on client_jobs for update using (user_id = auth.uid());
create policy "client_jobs_delete_own" on client_jobs for delete using (user_id = auth.uid());

-- job_payments: não tem user_id direto, isola via join no client_jobs dono do job
drop policy if exists "job_payments_select_own" on job_payments;
drop policy if exists "job_payments_insert_own" on job_payments;
drop policy if exists "job_payments_update_own" on job_payments;
drop policy if exists "job_payments_delete_own" on job_payments;
create policy "job_payments_select_own" on job_payments for select using (
  exists (select 1 from client_jobs j where j.id = job_payments.job_id and j.user_id = auth.uid())
);
create policy "job_payments_insert_own" on job_payments for insert with check (
  exists (select 1 from client_jobs j where j.id = job_payments.job_id and j.user_id = auth.uid())
);
create policy "job_payments_update_own" on job_payments for update using (
  exists (select 1 from client_jobs j where j.id = job_payments.job_id and j.user_id = auth.uid())
);
create policy "job_payments_delete_own" on job_payments for delete using (
  exists (select 1 from client_jobs j where j.id = job_payments.job_id and j.user_id = auth.uid())
);

-- goals
alter table goals enable row level security;
drop policy if exists "goals_select_own" on goals;
drop policy if exists "goals_insert_own" on goals;
drop policy if exists "goals_update_own" on goals;
drop policy if exists "goals_delete_own" on goals;
create policy "goals_select_own" on goals for select using (user_id = auth.uid());
create policy "goals_insert_own" on goals for insert with check (user_id = auth.uid());
create policy "goals_update_own" on goals for update using (user_id = auth.uid());
create policy "goals_delete_own" on goals for delete using (user_id = auth.uid());

-- goal_contributions
alter table goal_contributions enable row level security;
drop policy if exists "goal_contributions_select_own" on goal_contributions;
drop policy if exists "goal_contributions_insert_own" on goal_contributions;
drop policy if exists "goal_contributions_update_own" on goal_contributions;
drop policy if exists "goal_contributions_delete_own" on goal_contributions;
create policy "goal_contributions_select_own" on goal_contributions for select using (
  exists (select 1 from goals g where g.id = goal_contributions.goal_id and g.user_id = auth.uid())
);
create policy "goal_contributions_insert_own" on goal_contributions for insert with check (
  exists (select 1 from goals g where g.id = goal_contributions.goal_id and g.user_id = auth.uid())
);
create policy "goal_contributions_update_own" on goal_contributions for update using (
  exists (select 1 from goals g where g.id = goal_contributions.goal_id and g.user_id = auth.uid())
);
create policy "goal_contributions_delete_own" on goal_contributions for delete using (
  exists (select 1 from goals g where g.id = goal_contributions.goal_id and g.user_id = auth.uid())
);
