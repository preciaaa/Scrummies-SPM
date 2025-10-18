-- Ensure the 'notification' table exists with the expected schema used by the app
-- Safe to run multiple times

create table if not exists public.notification (
  id bigserial primary key,
  notification text not null,
  type text not null,
  received_by text not null,
  read_status boolean not null default false,
  created_at timestamp with time zone not null default now()
);

-- Helpful indexes
create index if not exists idx_notification_received_by on public.notification(received_by);
create index if not exists idx_notification_created_at on public.notification(created_at);
