-- "Public profile" now means public: anybody with the link may look, with an account or without one. Watching a live game is still for friends of both players.
-- Strangers are not told whether a player is online, and the friends they played appear as "A friend", because those never agreed to be on this page.
-- A private profile and a username nobody has give the same answer.

-- Whoever turned the switch on before now was promised "friends only", so they are asked again.
update public.players set shared = false where shared;

create or replace function public.friend_profile(p_handle text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.players; s jsonb; v_close boolean; -- the player or a friend of theirs
begin
  select * into t from public.players where handle = lower(p_handle); if not found or (not t.shared and t.user_id is distinct from me) then return null; end if;
  v_close := t.user_id is not distinct from me or coalesce(public.are_friends(me, t.user_id), false);
  select state into s from public.progress where user_id = t.user_id;
  return jsonb_build_object('handle', t.handle, 'name', t.name, 'online', case when v_close then public.here(t.seen_at) end, 'shared', t.shared,
    'state', jsonb_build_object('ratings', s -> 'ratings', 'solved', s -> 'solved', 'streakBest', s -> 'streakBest', 'rush', s -> 'rush', 'days', s -> 'days', 'bots', s -> 'bots', 'lessons', s -> 'lessons', 'drills', s -> 'drills',
      'reps', (select jsonb_object_agg(x.n, jsonb_build_object('ivl', x.v -> 'ivl')) from (select row_number() over () as n, e.value as v from jsonb_each(case when jsonb_typeof(s -> 'reps') = 'object' then s -> 'reps' else '{}' end) e) x),
      'mistakes', (select jsonb_agg(jsonb_build_object('srs', jsonb_build_object('ivl', m.value #> '{srs,ivl}'))) from jsonb_array_elements(case when jsonb_typeof(s -> 'mistakes') = 'array' then s -> 'mistakes' else '[]' end) m)),
    'games', (select coalesce(jsonb_agg(g.d order by g.o desc), '[]') from (
      select (x.data - 'review' - 'clocks' - 'starred' - 'source' - 'ref')
          || case when v_close or x.data ->> 'mode' is distinct from 'friend' then '{}' when x.data ->> 'me' = 'w' then '{"black": "A friend"}' when x.data ->> 'me' = 'b' then '{"white": "A friend"}' else '{"white": "A friend", "black": "A friend"}' end::jsonb
          || case when x.data #> '{review,w}' is null then '{}' else jsonb_build_object('review', jsonb_build_object(
          'w', jsonb_build_object('acc', x.data #> '{review,w,acc}', 'counts', jsonb_build_object('brilliant', x.data #> '{review,w,counts,brilliant}')),
          'b', jsonb_build_object('acc', x.data #> '{review,b,acc}', 'counts', jsonb_build_object('brilliant', x.data #> '{review,b,counts,brilliant}')))) end as d,
        case when jsonb_typeof(x.data -> 'date') = 'number' then (x.data ->> 'date')::numeric else 0 end as o
      from public.games x where x.user_id = t.user_id and jsonb_typeof(x.data) = 'object' order by o desc limit 1000) g));
end $$;

grant execute on function public.friend_profile(text) to anon, authenticated;
