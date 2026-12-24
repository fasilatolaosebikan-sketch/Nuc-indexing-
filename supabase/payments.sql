create table public.payments (
  reference text primary key,
  user_id uuid not null references auth.users(id),
  matriculation_number text not null,
  amount bigint not null,
  status text not null,
  paid_at timestamptz not null
);
alter table public.payments enable row level security;
-- Students see their own rows, admins see all. Only the server can write.
create policy "read payments" on public.payments for select to authenticated
using (
  user_id = auth.uid() or exists (
    select 1 from public.admin_profiles a
    where a.user_id = auth.uid() and a.role in ('admin','super_admin')
  )
);
