-- Friends, who is here, and challenges. Players never touch these tables: every question goes through the functions below,
-- which decide what may be seen. Nobody is ever told another player's email, account id or when they were last here.

create table public.players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  name text not null check (char_length(name) between 1 and 24),
  seen_at timestamptz not null default now()
);
create table public.friendships (
  asker uuid not null references public.players (user_id) on delete cascade,
  asked uuid not null references public.players (user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  told boolean not null default false,     -- the asker has seen that it was accepted
  hidden boolean not null default false,   -- the asker gave up on a request that had been declined
  made_at timestamptz not null default now(),
  primary key (asker, asked),
  check (asker <> asked)
);
create unique index friendships_pair on public.friendships (least(asker, asked), greatest(asker, asked));
create index friendships_asked on public.friendships (asked);
create table public.challenges (
  code text primary key check (code ~ '^[a-z0-9]{12}$'),  -- the same code as in the link to the game
  host uuid not null references public.players (user_id) on delete cascade,
  guest uuid not null references public.players (user_id) on delete cascade,
  variant text not null check (variant ~ '^[a-z0-9]{2,20}$'),
  tc text not null check (tc ~ '^\d{1,3}(\.\d{1,3})?\+\d{1,2}(\.\d{1,3})?$'),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
  told boolean not null default false,     -- the host has seen the answer
  made_at timestamptz not null default now()
);
create index challenges_host on public.challenges (host);
create index challenges_guest on public.challenges (guest);

alter table public.players enable row level security;
alter table public.friendships enable row level security;
alter table public.challenges enable row level security;
revoke all on public.players, public.friendships, public.challenges from anon, authenticated;

-- Tells a player's open pages to ask again. It carries nothing, and a message that cannot be sent never undoes what was done.
create policy "own pokes" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) = 'player:' || (select auth.uid())::text);
create function public.poke(p_who uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_who is not null then perform realtime.send('{}'::jsonb, 'poke', 'player:' || p_who::text, true); end if;
exception when others then null;
end $$;

-- A page speaks up every 50 seconds, and browsers slow a page in the background down to once a minute.
create function public.here(p_seen timestamptz) returns boolean language sql stable set search_path = '' as $$
  select p_seen > now() - interval '130 seconds';
$$;

create function public.tidy_name(p_name text) returns text language sql immutable set search_path = '' as $$
  select btrim(left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), 24));
$$;

-- Gives a player a username made from their name: "José" becomes jose, and the next José jose4821.
create function public.make_player(p_who uuid, p_name text, p_seen timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare base text := left(regexp_replace(lower(normalize(p_name, NFKD)), '[^a-z0-9]', '', 'g'), 15);
begin
  if length(base) < 3 then base := 'player'; end if;
  for i in 0..40 loop
    begin
      insert into public.players (user_id, handle, name, seen_at)
        values (p_who, case when i = 0 and base <> 'player' then base else base || (1000 + floor(random() * 9000))::int end, p_name, p_seen);
      return;
    exception when unique_violation then
      if exists (select 1 from public.players where user_id = p_who) then return; end if; -- another tab got there first
    end;
  end loop;
  raise exception 'No free username was found.';
end $$;

create function public.me_or_stop() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.players where user_id = auth.uid()) then raise exception 'Not signed in' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- Says "I am here" and brings back everything there is to show. Null until the player has a name.
create function public.social(p_name text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_name text := public.tidy_name(p_name); was timestamptz; pal uuid;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select seen_at into was from public.players where user_id = me;
  if not found then
    if v_name = '' then return null; end if;
    perform public.make_player(me, v_name, now());
  else
    update public.players set seen_at = now(), name = case when v_name = '' then name else v_name end where user_id = me;
    if not public.here(was) then
      for pal in select p.user_id from public.friendships f join public.players p on p.user_id = case when f.asker = me then f.asked else f.asker end
        where me in (f.asker, f.asked) and f.status = 'accepted' and public.here(p.seen_at) loop perform public.poke(pal); end loop;
    end if;
  end if;
  delete from public.challenges where me in (host, guest) and made_at < now() - interval '25 hours'; -- the links run out then too
  return jsonb_build_object(
    'me', (select jsonb_build_object('handle', handle, 'name', name) from public.players where user_id = me),
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name, 'online', public.here(p.seen_at)) order by lower(p.name), p.handle), '[]')
      from public.friendships f join public.players p on p.user_id = case when f.asker = me then f.asked else f.asker end where me in (f.asker, f.asked) and f.status = 'accepted'),
    'asks', (select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name) order by f.made_at desc), '[]')
      from public.friendships f join public.players p on p.user_id = f.asker where f.asked = me and f.status = 'pending'),
    -- A request that was declined looks like one that was never answered. Nobody needs to be told that.
    'sent', (select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name) order by f.made_at desc), '[]')
      from public.friendships f join public.players p on p.user_id = f.asked where f.asker = me and f.status <> 'accepted' and not f.hidden),
    'news', (select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name) order by f.made_at desc), '[]')
      from public.friendships f join public.players p on p.user_id = f.asked where f.asker = me and f.status = 'accepted' and not f.told),
    'calls', (select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'handle', p.handle, 'name', p.name, 'variant', c.variant, 'tc', c.tc) order by c.made_at desc), '[]')
      from public.challenges c join public.players p on p.user_id = c.host where c.guest = me and c.status = 'sent'),
    'out', (select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'handle', p.handle, 'name', p.name, 'variant', c.variant, 'tc', c.tc, 'status', c.status, 'told', c.told) order by c.made_at desc), '[]')
      from public.challenges c join public.players p on p.user_id = c.guest where c.host = me));
end $$;

-- The page is closing. Ten seconds of grace, so that another open tab or a reload can speak up first.
create function public.bye() returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.players set seen_at = least(seen_at, now() - interval '120 seconds') where user_id = auth.uid();
  perform public.poke(auth.uid());
end $$;

create function public.set_handle(p_handle text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); h text := lower(btrim(p_handle, ' @'));
begin
  if h is null or h !~ '^[a-z0-9_]{3,20}$' then return 'bad'; end if;
  update public.players set handle = h where user_id = me; perform public.poke(me); return 'ok';
exception when unique_violation then return 'taken';
end $$;

create function public.befriend(p_handle text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); them uuid; f public.friendships;
begin
  select user_id into them from public.players where handle = lower(btrim(p_handle, ' @'));
  if them is null then return 'nobody'; end if; if them = me then return 'self'; end if;
  insert into public.friendships (asker, asked) select me, them
    where (select count(*) from public.friendships where asker = me and status <> 'accepted') < 30 and (select count(*) from public.friendships where me in (asker, asked) and status = 'accepted') < 300
    on conflict do nothing;
  if found then perform public.poke(them); perform public.poke(me); return 'sent'; end if;
  select * into f from public.friendships where (asker = me and asked = them) or (asker = them and asked = me) for update;
  if not found then return 'full'; end if;
  if f.status = 'accepted' then return 'already'; end if;
  if f.asker = me then update public.friendships set hidden = false where asker = me and asked = them; perform public.poke(me); return 'sent'; end if;
  if f.hidden then -- they asked, were declined and gave up: this is a new question, the other way round
    update public.friendships set asker = me, asked = them, status = 'pending', told = false, hidden = false, made_at = now() where asker = them and asked = me;
    perform public.poke(them); perform public.poke(me); return 'sent';
  end if;
  update public.friendships set status = 'accepted', told = false where asker = them and asked = me; perform public.poke(them); perform public.poke(me); return 'accepted';
end $$;

create function public.answer_friend(p_handle text, p_yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); them uuid;
begin
  update public.friendships f set status = case when p_yes then 'accepted' else 'declined' end, told = false from public.players p
    where p.handle = p_handle and f.asker = p.user_id and f.asked = me and f.status = 'pending' returning f.asker into them;
  if p_yes then perform public.poke(them); end if; perform public.poke(me);
end $$;

-- Ends a friendship, or takes a request back. A declined request stays on record, so it cannot be sent again and again.
create function public.unfriend(p_handle text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); them uuid;
begin
  select user_id into them from public.players where handle = p_handle; if them is null then return; end if;
  update public.friendships set hidden = true where asker = me and asked = them and status = 'declined';
  delete from public.friendships where (asker = me and asked = them and status <> 'declined') or (asker = them and asked = me and status = 'accepted');
  if found then delete from public.challenges where (host = me and guest = them) or (host = them and guest = me); perform public.poke(them); end if;
  perform public.poke(me);
end $$;

-- Tells a friend about a game that is already waiting behind a link. One open challenge per friend, and one friend per game.
create function public.challenge(p_code text, p_handle text, p_variant text, p_tc text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); them uuid; before uuid;
begin
  select p.user_id into them from public.players p join public.friendships f on f.status = 'accepted' and ((f.asker = me and f.asked = p.user_id) or (f.asked = me and f.asker = p.user_id)) where p.handle = p_handle;
  if them is null then return 'stranger'; end if;
  select guest into before from public.challenges where code = p_code and host = me;
  insert into public.challenges as c (code, host, guest, variant, tc) values (p_code, me, them, p_variant, p_tc)
    on conflict (code) do update set guest = them, status = 'sent', told = false, made_at = now() where c.host = me;
  if not found then return 'taken'; end if;
  delete from public.challenges where host = me and guest = them and code <> p_code and status = 'sent';
  if before is distinct from them then perform public.poke(before); end if; perform public.poke(them); perform public.poke(me); return 'sent';
end $$;

create function public.answer_challenge(p_code text, p_yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); v_host uuid;
begin
  update public.challenges set status = case when p_yes then 'accepted' else 'declined' end, told = false where code = p_code and guest = me and status = 'sent' returning host into v_host;
  perform public.poke(v_host); perform public.poke(me);
end $$;

create function public.drop_challenge(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); v_guest uuid;
begin
  delete from public.challenges where code = p_code and host = me returning guest into v_guest;
  perform public.poke(v_guest); perform public.poke(me);
end $$;

-- An answer has been read: a friendship accepted (by username) or a challenge answered (by code).
create function public.noted(p_handle text default null, p_code text default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop();
begin
  update public.friendships f set told = true from public.players p where p.handle = p_handle and f.asker = me and f.asked = p.user_id and f.status = 'accepted';
  update public.challenges set told = true where code = p_code and host = me and status <> 'sent';
  perform public.poke(me);
end $$;

-- Supabase lets everybody call new functions, so that is taken back first. The helpers stay private.
revoke all on function public.poke(uuid), public.here(timestamptz), public.tidy_name(text), public.make_player(uuid, text, timestamptz), public.me_or_stop(),
  public.social(text), public.bye(), public.set_handle(text), public.befriend(text), public.answer_friend(text, boolean), public.unfriend(text),
  public.challenge(text, text, text, text), public.answer_challenge(text, boolean), public.drop_challenge(text), public.noted(text, text) from public, anon, authenticated;
grant execute on function public.social(text), public.bye(), public.set_handle(text), public.befriend(text), public.answer_friend(text, boolean), public.unfriend(text),
  public.challenge(text, text, text, text), public.answer_challenge(text, boolean), public.drop_challenge(text), public.noted(text, text) to authenticated;

-- Everybody who already has an account and a name can be found from the first day.
do $$ declare r record; begin
  for r in select user_id, public.tidy_name(state #>> '{settings,name}') as name from public.progress order by updated_at loop
    if r.name <> '' then perform public.make_player(r.user_id, r.name, 'epoch'); end if;
  end loop;
end $$;
