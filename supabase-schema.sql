-- Jalankan seluruh SQL ini di Supabase SQL Editor pada PROJECT BARU.
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  category text not null,
  note text,
  transaction_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_date_idx
on public.transactions(user_id, transaction_date desc);

alter table public.transactions enable row level security;

drop policy if exists "Users can view own transactions" on public.transactions;
create policy "Users can view own transactions" on public.transactions
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own transactions" on public.transactions;
create policy "Users can insert own transactions" on public.transactions
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete own transactions" on public.transactions;
create policy "Users can delete own transactions" on public.transactions
for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique(user_id, month)
);

alter table public.monthly_budgets enable row level security;

drop policy if exists "Users can view own budgets" on public.monthly_budgets;
create policy "Users can view own budgets" on public.monthly_budgets
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own budgets" on public.monthly_budgets;
create policy "Users can insert own budgets" on public.monthly_budgets
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own budgets" on public.monthly_budgets;
create policy "Users can update own budgets" on public.monthly_budgets
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Catatan: jangan pernah memasukkan service_role key ke aplikasi frontend.
