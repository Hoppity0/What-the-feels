-- What The Feels: the server stores sealed text it cannot read.

create table public.vaults (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- The data key, sealed with the user's recovery phrase. Useless without the phrase.
  wrapped_key text not null check (length(wrapped_key) < 500),
  key_id text not null check (length(key_id) < 50),
  created_at timestamptz not null default now()
);

create sequence public.record_rev;

create table public.records (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  blob text check (length(blob) < 400000),
  deleted boolean not null default false,
  rev bigint not null default 0,
  primary key (user_id, id),
  -- A deleted record keeps no content, only the fact that it is gone.
  check ((deleted and blob is null) or (not deleted and blob is not null))
);
create index records_by_rev on public.records (user_id, rev);

-- Give every change a new, always-increasing number so phones can ask "what's new since…".
create function public.stamp_record() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- One writer at a time per user, so a phone can never skip past a slower write.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  -- A deletion is final. A late edit from another phone can't bring the entry back.
  if tg_op = 'UPDATE' and old.deleted then
    new.deleted := true;
    new.blob := null;
  end if;
  new.rev := nextval('public.record_rev');
  return new;
end $$;
create trigger stamp_record before insert or update on public.records
  for each row execute function public.stamp_record();

-- How many companion messages were sent today. A number, never the words.
create table public.companion_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  messages int not null default 0,
  primary key (user_id, day)
);

-- Replies people chose to report. Deliberately not linked to an account.
create table public.reply_reports (
  id bigint generated always as identity primary key,
  reply text not null check (length(reply) between 1 and 4000),
  reason text not null check (reason in ('harmful', 'offensive', 'wrong', 'other')),
  created_on date not null default current_date
);

alter table public.vaults enable row level security;
alter table public.records enable row level security;
alter table public.companion_usage enable row level security;
alter table public.reply_reports enable row level security;

create policy "own vault" on public.vaults for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own records" on public.records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "send a report" on public.reply_reports for insert to authenticated with check (true);
-- companion_usage has no policy: only the functions below can touch it.

revoke all on public.vaults, public.records, public.companion_usage, public.reply_reports from anon, authenticated;
revoke all on sequence public.record_rev from anon, authenticated;
grant select, insert, update on public.vaults, public.records to authenticated;
grant insert (reply, reason) on public.reply_reports to authenticated;

-- For someone who lost their recovery phrase: erase the backup nobody can open.
create function public.reset_backup() returns void language sql security definer set search_path = '' as $$
  delete from public.records where user_id = (select auth.uid());
  delete from public.vaults where user_id = (select auth.uid());
$$;

-- Counts one message. Returns false once today's limit is used up.
create function public.count_companion_message(daily_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  if auth.uid() is null then return false; end if;
  delete from public.companion_usage where user_id = auth.uid() and day < current_date;
  insert into public.companion_usage as u (user_id, messages) values (auth.uid(), 1)
    on conflict (user_id, day) do update set messages = u.messages + 1
    returning messages into used;
  return used <= daily_limit;
end $$;

revoke execute on function public.stamp_record(), public.reset_backup(), public.count_companion_message(int) from public, anon;
grant execute on function public.reset_backup(), public.count_companion_message(int) to authenticated;
