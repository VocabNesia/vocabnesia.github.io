-- VocabNesia V4.0: one revisioned backup document per authenticated user.
-- Run this in the Supabase SQL Editor before enabling cloud sync in the app.

create table if not exists public.vocabnesia_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision bigint not null check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.vocabnesia_user_state enable row level security;

drop policy if exists "Users can read their own VocabNesia state" on public.vocabnesia_user_state;
create policy "Users can read their own VocabNesia state"
  on public.vocabnesia_user_state
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.vocabnesia_user_state from anon, authenticated;
grant select on table public.vocabnesia_user_state to authenticated;

create or replace function public.vocabnesia_sync_state(
  p_payload jsonb,
  p_expected_revision bigint
)
returns table (revision bigint, payload jsonb, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'Invalid expected revision' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Payload must be a JSON object' using errcode = '22023';
  end if;
  if pg_column_size(p_payload) > 20 * 1024 * 1024 then
    raise exception 'Payload exceeds 20 MB' using errcode = '54000';
  end if;

  if p_expected_revision = 0 then
    insert into public.vocabnesia_user_state as current_state (user_id, revision, payload, updated_at)
    values (v_user_id, 1, p_payload, now())
    on conflict (user_id) do nothing
    returning current_state.revision, current_state.payload, current_state.updated_at
      into revision, payload, updated_at;
    if not found then
      raise exception 'SYNC_CONFLICT' using errcode = '40001';
    end if;
  else
    update public.vocabnesia_user_state as current_state
      set payload = p_payload,
          revision = current_state.revision + 1,
          updated_at = now()
      where current_state.user_id = v_user_id
        and current_state.revision = p_expected_revision
    returning current_state.revision, current_state.payload, current_state.updated_at
      into revision, payload, updated_at;
    if not found then
      raise exception 'SYNC_CONFLICT' using errcode = '40001';
    end if;
  end if;

  return next;
end;
$$;

revoke all on function public.vocabnesia_sync_state(jsonb, bigint) from public, anon;
grant execute on function public.vocabnesia_sync_state(jsonb, bigint) to authenticated;
