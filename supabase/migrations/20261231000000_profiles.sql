-- One switch, "public profile", off until a player turns it on. On, it lets friends (and nobody else) see their ratings, record and games,
-- and lets people who are friends with both players watch a game while it is being played. As before, nobody touches the tables themselves.

alter table public.players add column shared boolean not null default false;

create table public.live (
  code text primary key check (code ~ '^[a-z0-9]{12}$'),
  host uuid references public.players (user_id) on delete cascade,
  guest uuid references public.players (user_id) on delete cascade,
  state jsonb check (state is null or (jsonb_typeof(state) = 'object' and octet_length(state::text) < 20000)),  -- null for as long as nobody may watch
  at timestamptz not null default now(),
  check (host <> guest)
);
create index live_host on public.live (host);
create index live_guest on public.live (guest);
create index live_at on public.live (at);
create table public.watchers (
  code text not null references public.live (code) on delete cascade,
  user_id uuid not null references public.players (user_id) on delete cascade,
  side text not null default '' check (side in ('', 'h', 'g')),  -- for the host or the guest: colours change when they play again
  seen_at timestamptz not null default now(),
  cheered_at timestamptz not null default 'epoch',
  primary key (code, user_id)
);
alter table public.live enable row level security;
alter table public.watchers enable row level security;
revoke all on public.live, public.watchers from anon, authenticated;

create function public.are_friends(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted' and ((f.asker = p_a and f.asked = p_b) or (f.asker = p_b and f.asked = p_a)));
$$;
-- Both players have an account and have agreed to be seen.
create function public.on_show(p_live public.live) returns boolean language sql stable security definer set search_path = '' as $$
  select p_live.host is not null and p_live.guest is not null and (select count(*) from public.players p where p.user_id in (p_live.host, p_live.guest) and p.shared) = 2;
$$;
-- The host's page speaks up once a minute, so a silent game is not being played any more.
create function public.may_watch(p_live public.live, p_who uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select p_live.at > now() - interval '150 seconds' and p_who not in (p_live.host, p_live.guest) and public.are_friends(p_who, p_live.host) and public.are_friends(p_who, p_live.guest) and public.on_show(p_live);
$$;
create function public.seat_of(p_live public.live, p_side text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name) from public.players p where p.user_id = case when (p_live.state ->> 'host') = p_side then p_live.host else p_live.guest end;
$$;
create function public.crowd(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name, 'side', w.side) order by lower(p.name), p.handle), '[]')
    from public.watchers w join public.players p on p.user_id = w.user_id where w.code = p_code and w.seen_at > now() - interval '100 seconds';
$$;
-- Said to everybody at the board: the players and whoever is watching.
create function public.tell(p_code text, p_event text, p_what jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin perform realtime.send(p_what, p_event, 'watch:' || p_code, true); exception when others then null; end $$;
create function public.may_hear(p_topic text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.live l where l.code = substr(p_topic, 7) and ((select auth.uid()) in (l.host, l.guest) or public.may_watch(l, (select auth.uid()))));
$$;
create policy "games being watched" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'watch:%' and (select public.may_hear((select realtime.topic()))));

-- A player sits down at a board, and the host says what is on it. Answers whether anybody may watch, and who is watching.
-- While nobody may, the game itself is not kept, whatever was sent.
create function public.live_say(p_code text, p_host boolean, p_state jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); l public.live; v_open boolean; v_new boolean; pal uuid;
begin
  insert into public.live as t (code, host, guest) values (p_code, case when p_host then me end, case when not p_host then me end)
    on conflict (code) do update set host = case when p_host then coalesce(t.host, me) else t.host end, guest = case when p_host then t.guest else coalesce(t.guest, me) end
    where me is distinct from case when p_host then t.guest else t.host end
    returning * into l;
  if l.code is null or me is distinct from (case when p_host then l.host else l.guest end) then return jsonb_build_object('open', false, 'crowd', '[]'::jsonb); end if; -- somebody else's seat
  v_open := public.on_show(l);
  if p_host then
    v_new := v_open and l.state is null and p_state is not null;
    update public.live set state = case when v_open then p_state end, at = now() where code = p_code;
    if v_open and p_state is not null then perform public.tell(p_code, 'state', p_state); end if;
    if v_new then
      for pal in select p.user_id from public.players p where public.here(p.seen_at) and p.user_id not in (l.host, l.guest) and public.are_friends(p.user_id, l.host) and public.are_friends(p.user_id, l.guest) loop perform public.poke(pal); end loop;
    end if;
  end if;
  return jsonb_build_object('open', v_open, 'crowd', case when v_open then public.crowd(p_code) else '[]'::jsonb end);
end $$;
create function public.live_leave(p_code text) returns void language sql security definer set search_path = '' as $$
  update public.live set at = now() - interval '1 hour', state = null where code = p_code and host = (select auth.uid());
$$;

-- Watching: says "still here" as well, and carries which side somebody is on. Null when there is nothing they may see.
create function public.watch(p_code text, p_side text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); l public.live; w public.watchers; v_side text := case when p_side in ('', 'h', 'g') then p_side end;
begin
  select * into l from public.live where code = p_code; if not found or l.state is null or public.may_watch(l, me) is not true then return null; end if;
  select * into w from public.watchers where code = p_code and user_id = me;
  insert into public.watchers as t (code, user_id, side) values (p_code, me, coalesce(v_side, '')) on conflict (code, user_id) do update set seen_at = now(), side = coalesce(v_side, t.side);
  if w.code is null or w.seen_at < now() - interval '100 seconds' or w.side is distinct from coalesce(v_side, w.side) then perform public.tell(p_code, 'crowd', jsonb_build_object('crowd', public.crowd(p_code))); end if;
  return jsonb_build_object('state', l.state, 'age', round(extract(epoch from now() - l.at) * 1000), 'white', public.seat_of(l, 'w'), 'black', public.seat_of(l, 'b'), 'crowd', public.crowd(p_code));
end $$;
create function public.unwatch(p_code text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.watchers where code = p_code and user_id = auth.uid(); if found then perform public.tell(p_code, 'crowd', jsonb_build_object('crowd', public.crowd(p_code))); end if;
end $$;
-- A few fixed words and no others, so that nobody can be told a move.
create function public.cheer(p_code text, p_kind text) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); l public.live; w public.watchers;
begin
  if p_kind is null or p_kind not in ('go', 'wow', 'ouch', 'clap') then return false; end if;
  select * into l from public.live where code = p_code; if not found or l.state is null or public.may_watch(l, me) is not true then return false; end if;
  update public.watchers set cheered_at = now(), seen_at = now() where code = p_code and user_id = me and cheered_at < now() - interval '2 seconds' returning * into w; if w.code is null then return false; end if;
  perform public.tell(p_code, 'cheer', (select jsonb_build_object('handle', handle, 'name', name, 'side', w.side, 'kind', p_kind) from public.players where user_id = me)); return true;
end $$;

-- The switch. Turning it off also ends any watching at once.
create function public.set_shared(p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); v_code text; pal uuid;
begin
  update public.players set shared = coalesce(p_on, false) where user_id = me;
  if p_on is not true then for v_code in update public.live set state = null where me in (host, guest) and state is not null returning code loop perform public.tell(v_code, 'gone', '{}'); end loop; end if;
  for pal in select p.user_id from public.players p where public.here(p.seen_at) and public.are_friends(me, p.user_id) loop perform public.poke(pal); end loop;
  perform public.poke(me);
end $$;

-- A friend's profile, or one's own as friends see it. Null when it is not shared. Settings, goals, saved openings and mistakes are never in it: only how many.
create function public.friend_profile(p_handle text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.me_or_stop(); t public.players; s jsonb;
begin
  select * into t from public.players where handle = lower(p_handle); if not found or (t.user_id <> me and not (t.shared and public.are_friends(me, t.user_id))) then return null; end if;
  select state into s from public.progress where user_id = t.user_id;
  return jsonb_build_object('handle', t.handle, 'name', t.name, 'online', public.here(t.seen_at), 'shared', t.shared,
    'state', jsonb_build_object('ratings', s -> 'ratings', 'solved', s -> 'solved', 'streakBest', s -> 'streakBest', 'rush', s -> 'rush', 'days', s -> 'days', 'bots', s -> 'bots', 'lessons', s -> 'lessons', 'drills', s -> 'drills',
      'reps', (select jsonb_object_agg(x.n, jsonb_build_object('ivl', x.v -> 'ivl')) from (select row_number() over () as n, e.value as v from jsonb_each(case when jsonb_typeof(s -> 'reps') = 'object' then s -> 'reps' else '{}' end) e) x),
      'mistakes', (select jsonb_agg(jsonb_build_object('srs', jsonb_build_object('ivl', m.value #> '{srs,ivl}'))) from jsonb_array_elements(case when jsonb_typeof(s -> 'mistakes') = 'array' then s -> 'mistakes' else '[]' end) m)),
    'games', (select coalesce(jsonb_agg(g.d order by g.o desc), '[]') from (
      select (x.data - 'review' - 'clocks' - 'starred' - 'source' - 'ref') || case when x.data #> '{review,w}' is null then '{}' else jsonb_build_object('review', jsonb_build_object(
          'w', jsonb_build_object('acc', x.data #> '{review,w,acc}', 'counts', jsonb_build_object('brilliant', x.data #> '{review,w,counts,brilliant}')),
          'b', jsonb_build_object('acc', x.data #> '{review,b,acc}', 'counts', jsonb_build_object('brilliant', x.data #> '{review,b,counts,brilliant}')))) end as d,
        case when jsonb_typeof(x.data -> 'date') = 'number' then (x.data ->> 'date')::numeric else 0 end as o
      from public.games x where x.user_id = t.user_id and jsonb_typeof(x.data) = 'object' order by o desc limit 1000) g));
end $$;

create or replace function public.social(p_name text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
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
  delete from public.live where at < now() - interval '1 day'; -- anybody's: watched moves are not kept
  return jsonb_build_object(
    'me', (select jsonb_build_object('handle', handle, 'name', name, 'shared', shared) from public.players where user_id = me),
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name, 'online', public.here(p.seen_at), 'shared', p.shared) order by lower(p.name), p.handle), '[]')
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
      from public.challenges c join public.players p on p.user_id = c.guest where c.host = me),
    'live', (select coalesce(jsonb_agg(jsonb_build_object('code', l.code, 'white', public.seat_of(l, 'w'), 'black', public.seat_of(l, 'b'), 'variant', l.state ->> 'variant', 'tc', l.state ->> 'tc') order by l.at desc), '[]')
      from public.live l where l.state is not null and jsonb_typeof(l.state -> 'end') is distinct from 'object' and public.may_watch(l, me)));
end $$;

revoke all on function public.are_friends(uuid, uuid), public.on_show(public.live), public.may_watch(public.live, uuid), public.seat_of(public.live, text), public.crowd(text), public.tell(text, text, jsonb), public.may_hear(text),
  public.live_say(text, boolean, jsonb), public.live_leave(text), public.watch(text, text), public.unwatch(text), public.cheer(text, text), public.set_shared(boolean), public.friend_profile(text) from public, anon, authenticated;
grant execute on function public.may_hear(text), public.live_say(text, boolean, jsonb), public.live_leave(text), public.watch(text, text), public.unwatch(text), public.cheer(text, text), public.set_shared(boolean), public.friend_profile(text) to authenticated;
