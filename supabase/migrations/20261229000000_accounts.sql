-- Optional accounts for Kingside. Each player can read and write only their own rows.

create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint progress_size check (octet_length(state::text) < 3000000)
);

create table public.games (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 200),
  data jsonb,                              -- null once deleted, so other devices learn about it
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  constraint games_size check (data is null or octet_length(data::text) < 400000)
);
create index games_changes on public.games (user_id, updated_at);

alter table public.progress enable row level security;
alter table public.games enable row level security;

create policy "own progress" on public.progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own games" on public.games for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.progress, public.games from anon;
grant select, insert, update, delete on public.progress, public.games to authenticated;

-- The server owns revisions and timestamps, so a device with a wrong clock cannot confuse the others.
create function public.touch_progress() returns trigger language plpgsql set search_path = '' as $$
begin
  new.rev := case when tg_op = 'UPDATE' then old.rev + 1 else 1 end;
  new.updated_at := now();
  return new;
end $$;
create trigger touch_progress before insert or update on public.progress
  for each row execute function public.touch_progress();

create function public.touch_game() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not exists (select 1 from public.games g where g.user_id = new.user_id and g.id = new.id)
     and (select count(*) from public.games g where g.user_id = new.user_id) >= 3000 then
    raise exception 'This account has reached its limit of 3000 saved games.';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger touch_game before insert or update on public.games
  for each row execute function public.touch_game();

-- Lets a signed-in player erase their own account. Their rows go with it.
create function public.delete_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
