-- TapCare Payment Transactions table for Supabase (PostgreSQL)
-- Run this once in your Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Access is locked down via Row Level Security so only your Node.js/Express backend
-- using SUPABASE_SERVICE_ROLE_KEY can read or write payment records.

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  cf_order_id text,
  cf_payment_id text,
  amount_inr numeric(12, 2) not null check (amount_inr >= 0),
  currency text not null default 'INR',
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'PAID', 'FAILED', 'USER_DROPPED', 'EXPIRED', 'REFUNDED', 'REFUND_PENDING')),
  environment text not null default 'TEST'
    check (environment in ('TEST', 'PRODUCTION')),
  payment_method text,
  payment_group text,
  bank_reference text,
  customer_name text,
  customer_email text,
  customer_phone text,
  last_event_type text,
  failure_reason text,
  webhook_verified boolean not null default false,
  refund_id text,
  cf_refund_id text,
  refund_amount numeric(12, 2),
  refund_status text,
  refund_note text,
  payment_time timestamptz,
  raw_event jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payment_transactions_status
  on public.payment_transactions (status);

create index if not exists idx_payment_transactions_updated_at
  on public.payment_transactions (updated_at desc);

create index if not exists idx_payment_transactions_cf_payment_id
  on public.payment_transactions (cf_payment_id)
  where cf_payment_id is not null;

-- Keep updated_at current on every modification
create or replace function public.set_payment_transactions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_payment_transactions_updated_at on public.payment_transactions;
create trigger trg_payment_transactions_updated_at
  before update on public.payment_transactions
  for each row
  execute function public.set_payment_transactions_updated_at();

-- Enable Row Level Security with no anon/public policies (server service-role only)
alter table public.payment_transactions enable row level security;
revoke all on table public.payment_transactions from anon, authenticated;
