import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import VGame from './VGame';
import type { End, Link as Wire, VSetup } from './VGame';
import { copy, Icon, Seg, TcPicker, toast } from '../components/ui';
import { Away, Ended, hostSays, OneTab, useAwake, useCall, useLong } from '../components/Room';
import { cleanCode, ranOut, shelf } from '../lib/rooms';
import type { Kept } from '../lib/rooms';
import { newCode, openRoom } from '../lib/peer';
import type { Room, Status, Trouble } from '../lib/peer';
import { initial, toFen, variantName, VARIANTS } from '../lib/variant';
import type { Color, VariantId } from '../lib/variant';
import { Door, publicName, useDoor, YourName } from '../components/Named';
import { invite, inviter } from '../lib/name';
import { get } from '../lib/store';
import { play } from '../lib/sound';
import { track } from '../lib/stats';
import { tag } from '../lib/via';
import { ShareButton } from '../components/Share';
import { dare } from '../lib/boast';
import { challenge, useCircle, withdraw } from '../lib/friends';
import { Invitees } from '../components/Friends';
import { Crowd } from '../components/Stage';
import { useStage } from '../lib/live';
interface Cfg { variant: VariantId; tc: string; host: Color; no: number; fen: string }
interface Save extends Kept { cfg: Cfg; moves: string[]; clock?: { w: number; b: number }; end?: End; gid?: string }
const rooms = shelf<Save>('of-room-'), rnd = (): Color => (Math.random() < 0.5 ? 'w' : 'b'), tcName = (t: string) => (t === '0+0' ? 'no clock' : t);
/** Sets up a game and returns its address. The browser that does this is the host. */
const makeRoom = (variant: VariantId, tc: string, side: Color, after = 'form') => { const c = newCode(); rooms.save(c, { cfg: { variant, tc, host: side, no: 1, fen: toFen(initial(variant)) }, moves: [], host: true }); track('invite_created', { kind: 'game', variant, after }); return invite(`/friend/${c}`, get().settings.name); };
export default function Friend() {
  const { code } = useParams(), [q] = useSearchParams(), c = useCircle(), to = code ? null : q.get('to'), mate = c.friends.find(f => f.handle === to), from = inviter(q.toString()), nav = useNavigate(), [v, setV] = useState<VariantId>('standard'), [tc, setTc] = useState('10+0'), [side, setSide] = useState<Color | 'r'>('r');
  if (code) { const id = cleanCode(code); return <OneTab key={id} room={id}><RoomView code={id} from={from} /></OneTab>; }
  const make = () => { const at = makeRoom(v, tc, side === 'r' ? rnd() : side); if (mate) { track('challenge_sent', { variant: v, online: !!mate.online }); void challenge(at.split(/[/?]/)[2], mate.handle, v, tc).catch(e => toast((e as Error).message)); } nav(at); };
  return <div className="page"><div className="head"><div><h1>{mate ? `Challenge ${mate.name}` : 'Play a friend'}</h1><p>{mate ? (mate.online ? 'They are here, and will see it at once. You get a link to the same game as well.' : 'They are not here right now. The challenge waits for a day, and you get a link to send them as well.') : 'Create a game, send the link, and it starts when they open it. No accounts, no app, no excuses.'}</p></div>{!mate && <Link className="btn" to="/friends">Friends</Link>}</div><OpenGames /><div className="panel stack" style={{ maxWidth: 780 }}><h3>Game</h3><Seg label="Variant" value={v} onChange={setV} options={[['standard', 'Standard'], ...VARIANTS.map(x => [x.id, x.name] as [VariantId, string])]} />{v !== 'standard' && <p className="mute small">{VARIANTS.find(x => x.id === v)?.blurb}</p>}<h3>Time</h3><TcPicker value={tc} onChange={setTc} /><h3>Your colour</h3><Seg label="Colour" value={side} onChange={setSide} options={[['w', 'White'], ['r', 'Random'], ['b', 'Black']]} /><YourName /><button className="btn pri" disabled={!!to && c.state === 'starting'} onClick={make}>{mate ? 'Send the challenge' : 'Create link'}</button></div></div>;
}
/** The way back to a game after its tab was closed. */
function OpenGames() {
  const [list, setList] = useState(() => rooms.list().filter(x => !x[1].end)); if (!list.length) return null;
  return <section className="stack" style={{ maxWidth: 780 }}><h2>Your open games</h2><div>{list.map(([c, s]) => <div key={c} className="todo"><span className="grow"><b>{s.met ? `Against ${s.foe ?? 'a friend'}` : s.host ? 'Waiting for somebody to join' : 'Waiting for your friend'}</b><br /><span className="mute small">{variantName(s.cfg.variant)}, {tcName(s.cfg.tc)}{s.moves.length ? `, move ${Math.floor(s.moves.length / 2) + 1}` : ''}</span></span><Link className="btn sm" to={s.host ? invite(`/friend/${c}`, get().settings.name) : `/friend/${c}`}>Open</Link><button className="btn sm icon" aria-label="Remove this game" onClick={() => { rooms.drop(c); withdraw(c); setList(list.filter(x => x[0] !== c)); }}><Icon n="close" /></button></div>)}</div></section>;
}
function RoomView({ code, from }: { code: string; from: string }) {
  const nav = useNavigate(), first = useRef(rooms.load(code)), host = !!first.current?.host, [status, setStatus] = useState<Status>('starting'), [why, setWhy] = useState<Trouble | undefined>(), [foe, setFoe] = useState(first.current?.foe || (!host && from) || 'Friend'), [full, setFull] = useState(false), [setup, setSetup] = useState<VSetup | null>(null), [chat, setChat] = useState<{ me: boolean; t: string }[]>([]), [text, setText] = useState(''), [again, setAgain] = useState<'' | 'me' | 'them'>(''), door = useDoor(!first.current && !ranOut(code), 'game'), inside = useRef(door.open), t0 = useRef(Date.now()), met = useRef(false); inside.current = door.open;
  const out = useCircle().out.find(o => o.code === code);
  const st = useRef<Save | null>(first.current), room = useRef<Room | null>(null), inbox = useRef<((m: any) => void) | null>(null), ag = useRef(again); ag.current = again; const me = (c: Cfg): Color => (host ? c.host : c.host === 'w' ? 'b' : 'w');
  const put = (s: Save) => { st.current = s; rooms.save(code, s); };
  const open = (s: Save, tag = '', late?: End) => { put(s); setSetup({ variant: s.cfg.variant, mode: 'peer', me: me(s.cfg), tc: s.cfg.tc, fen: s.cfg.variant === 'standard' ? undefined : s.cfg.fen, start: s.moves, clock: s.clock, key: `${s.cfg.no}-${tag}`, end: s.end, gid: s.gid, late }); };
  const sync = () => { const s = st.current!; room.current?.send({ t: 'sync', cfg: s.cfg, moves: s.moves, clock: s.clock, end: s.end, name: publicName() }); };
  /** How the game ended while this player was away, if what the friend says can be true. */
  const lateEnd = (s: Save, m: any): End | undefined => { const e = m.end; if (!e || s.end || !Array.isArray(m.moves) || m.moves.join() !== s.moves.join()) return; const w = e.winner === 'w' || e.winner === 'b' ? (e.winner as Color) : null, mine = me(s.cfg); if ((e.reason === 'resignation' && w === mine) || (['time', 'abandonment'].includes(e.reason) && w) || (e.reason === 'draw agreed' && !w)) return { winner: w, reason: e.reason }; };
  const begins = (a: unknown[], b: unknown[]) => a.length <= b.length && a.every((x, i) => x === b[i]);
  const next = () => { const c = st.current!.cfg; setAgain(''); open({ cfg: { ...c, no: c.no + 1, host: c.host === 'w' ? 'b' : 'w', fen: toFen(initial(c.variant)) }, moves: [], host: true, met: true, foe: st.current!.foe }, 'new'); sync(); };
  useEffect(() => { const s = first.current; if (s && (s.met || s.moves.length || s.end)) open(s, 'back'); }, []); // a game already begun goes straight back on the board
  /** Says who is here, which is what starts the game. Not before they have chosen a name. */
  const hello = () => { room.current?.send({ t: 'hello', name: publicName(), moves: st.current?.moves ?? [], no: st.current?.cfg.no ?? 0, end: st.current?.end }); play('join'); };
  useEffect(() => { if (door.open && status === 'connected') hello(); }, [door.open]);
  useEffect(() => {
    const r = openRoom(code, host, { status: (s, w) => { setStatus(s); setWhy(w); if (s === 'connected') { if (!met.current) { met.current = true; track('friend_connected', { kind: 'game', host, seconds: Math.round((Date.now() - t0.current) / 1000) }); } if (inside.current) { room.current = r; hello(); } } else if (s === 'lost' && st.current?.moves.length) play('gone'); }, message: m => {
      if (!m || typeof m !== 'object') return;
      if (m.name) { const n = String(m.name).slice(0, 24); setFoe(n); if (st.current) put({ ...st.current, foe: n }); }
      if (m.t === 'full') { setFull(true); r.close(); }
      else if (m.t === 'hello' && host) {
        const s = { ...st.current!, met: true }, theirs = Array.isArray(m.moves) ? m.moves.map(String) : [], same = m.no === s.cfg.no;
        if (same && !s.end && theirs.length > s.moves.length && begins(s.moves, theirs)) { const n = { ...s, moves: theirs }; open(n, 'r' + Date.now(), lateEnd(n, { ...m, moves: theirs })); }
        else { const e = same ? lateEnd(s, m) : undefined; if (e) open(s, 'r' + Date.now(), e); else { put(s); setSetup(x => { if (!x) open(s); return x; }); } } sync();
      } else if (m.t === 'sync' && !host) {
        const s = st.current, theirs = Array.isArray(m.moves) ? m.moves.map(String) : []; if (![...VARIANTS.map(x => x.id), 'standard'].includes(m.cfg?.variant)) return; const name = s?.foe ?? (m.name ? String(m.name).slice(0, 24) : undefined);
        if (s && s.cfg.no === m.cfg.no && (s.end || begins(theirs, s.moves))) { const e = lateEnd(s, { ...m, moves: theirs }); if (e) open(s, 'r' + Date.now(), e); else setSetup(x => { if (!x) open(s); return x; }); }
        else { setAgain(''); const n: Save = { cfg: m.cfg, moves: theirs, clock: m.clock, host: false, met: true, foe: name }; open(n, s ? 'r' + Date.now() : '', lateEnd(n, { ...m, moves: theirs })); }
      }
      else if (m.t === 'seat') { if (host) void stage.current.ask(); } // the friend has an account too, so perhaps somebody may watch
      else if (m.t === 'chat') { play('chat'); setChat(c => [...c.slice(-99), { me: false, t: String(m.text).slice(0, 300) }]); }
      else if (m.t === 'again') { if (ag.current === 'me') { if (host) next(); } else { play('notify'); setAgain('them'); } }
      else inbox.current?.(m);
    } }); room.current = r; return () => r.close();
  }, []);
  useEffect(() => { if (host && setup && out?.status === 'sent') withdraw(code); }, [!!setup, out?.status]); // somebody else came by the link
  // Friends of both may watch, when both share their games. Fog of War stays between the players: anybody watching would see through the fog.
  const clockAt = useRef(performance.now()), online = status === 'connected', signed = useCircle().state === 'ready'; useEffect(() => { clockAt.current = performance.now(); }, [online, setup?.key]);
  const live = useStage({ code, host, on: signed && !!setup && setup.variant !== 'fog' && !full, sat: () => room.current?.send({ t: 'seat' }), scene: () => { const s = st.current; if (!s) return null; const first = s.cfg.fen.split(' ')[1] === 'b' ? 1 : 0, run = online && s.moves.length && !s.end ? ((s.moves.length + first) % 2 ? 'b' : 'w') as Color : null, k = s.cfg.tc === '0+0' || !s.clock ? null : { ...s.clock }; if (k && run) k[run] = Math.max(0, k[run] - (performance.now() - clockAt.current)); return { at: Date.now(), no: s.cfg.no, variant: s.cfg.variant, tc: s.cfg.tc, host: s.cfg.host, fen: s.cfg.fen, moves: s.moves, clock: k, run, here: online, end: s.end ?? null }; } });
  const stage = useRef(live); stage.current = live; useEffect(() => { live.say(); }, [online, setup?.key]);
  const long = useLong(!setup && !host && status !== 'connected', 12000), url = location.origin + tag(invite(`/friend/${code}`, host ? get().settings.name : from), 'friend'), link: Wire = { send: m => room.current?.send(m), online: status === 'connected', foe, inbox };
  useEffect(() => { if (long) track('friend_missing', { kind: 'game', why: why ?? status }); }, [long]); useEffect(() => { if (why && !['away', 'asleep', 'reopening'].includes(why)) track('connection_error', { kind: 'game', host, why }); }, [why]); useAwake(!setup); useCall(host && status === 'connected' && !setup, 'Your friend is here');
  const rematch = () => { if (status !== 'connected') return toast(`${foe} is not here. The rematch can start when they come back.`); room.current?.send({ t: 'again' }); if (ag.current === 'them') { if (host) next(); } else { setAgain('me'); track('rematch_asked', { host }); } };
  if (full) return <div className="page"><h1>This game already has two players</h1><p className="sub">Ask your friend for a new link, or start your own.</p><div><button className="btn pri" onClick={() => nav('/friend')}>Create a game</button></div></div>;
  if (!setup && !host && ranOut(code) && status === 'lost') return <Ended from={from} again="Create a game" to="/friend" />;
  if (!setup && !door.open) return <Door kind="game" from={from} title={from ? `${from} wants to play you` : 'A friend wants to play you'} join="Join the game" ready={status === 'connected'} stay={door.stay} />;
  if (!setup) return <div className="page solo" style={{ maxWidth: 620 }}><h1>{host ? (out ? (out.status === 'declined' ? `${out.name} cannot play right now` : out.status === 'accepted' ? `${out.name} is on the way` : `Waiting for ${out.name}`) : 'Send this to a friend, then come back') : from ? `Joining ${from}’s game` : 'Joining the game'}</h1>{host ? <>{out && <p className="sub">{out.status === 'declined' ? 'The board is still set up. This link opens it for anybody else.' : out.status === 'accepted' ? 'They opened the game a moment ago. It starts as soon as the two of you are connected.' : 'They have a notification here. This link opens the same game, if you want to send it as well.'}</p>}<div className="row"><input type="text" readOnly value={url} aria-label="Game link" className="grow" style={{ width: 'auto' }} onFocus={e => e.target.select()} /></div><div className="row"><ShareButton className="btn pri grow" surface="friend" path={invite(`/friend/${code}`, get().settings.name)} text={dare(`${variantName(first.current!.cfg.variant)}, ${tcName(first.current!.cfg.tc)}`)} label="Share the invitation" /><button className="btn grow" onClick={() => { track('share_tapped', { surface: 'friend' }); void copy(url, 'Link copied').then(ok => ok && track('share_completed', { surface: 'friend', how: 'copy' })); }}>Copy link</button></div><p role="status">{hostSays(status, why)}</p><p className="sub">{variantName(first.current!.cfg.variant)}, {tcName(first.current!.cfg.tc)}. {out && out.status !== 'declined' ? <>Look around the site if you like. I call you when {out.name} is at the board.</> : <><b>Come straight back to this page after sending it.</b> On a phone it falls asleep while you are in another app, and your friend sits at an empty board until you look.</>}</p><Invitees code={code} variant={first.current!.cfg.variant} tc={first.current!.cfg.tc} /><p className="mute small">Closed it by accident? Open the same link in this browser and you are the host again.</p><p className="mute small">The link works for a day. <button className="link" onClick={() => { rooms.drop(code); withdraw(code); nav('/friend'); }}>Cancel the invitation</button></p></> : status === 'connected' ? <p role="status">Connected, starting…</p> : <><Away from={from} mine={!!from && from === get().settings.name} long={long} why={why ?? (long && status === 'starting' ? 'broker' : undefined)} />{long && <button className="link" onClick={() => nav('/friend')}>Start my own game instead</button>}</>}</div>;
  return <VGame key={setup.key} setup={setup} link={link} onExit={() => nav('/friend')} other={() => { const c = st.current!.cfg; nav(makeRoom(c.variant, c.tc, rnd(), host ? 'host' : 'guest')); }} again={rematch} onState={(moves, _f, clock, end, gid) => { put({ ...st.current!, moves, clock, end: end ?? undefined, gid }); clockAt.current = performance.now(); live.say(); }} aside={<><Crowd fans={live.crowd} cheers={live.cheers} sides={host ? { h: 'you', g: foe } : { h: foe, g: 'you' }} /><div className="panel stack" style={{ gap: 8 }}><p className="small" role="status">{status === 'connected' ? <span className="ok">Connected to {foe}</span> : <span className="err">{foe === 'Friend' ? 'Your friend' : foe} is away. {st.current?.end ? 'The game is over.' : `The game is saved${st.current?.cfg.tc === '0+0' ? '' : ' and the clock is stopped'} until they come back.`}</span>}</p><div className="chat">{chat.map((c, i) => <div key={i}><b>{c.me ? 'You' : foe}</b> {c.t}</div>)}</div><form className="row" onSubmit={e => { e.preventDefault(); const t = text.trim(); if (!t) return; link.send({ t: 'chat', text: t }); setChat(c => [...c.slice(-99), { me: true, t }]); setText(''); }}><input className="grow" style={{ width: 'auto' }} type="text" maxLength={300} aria-label="Message" placeholder={`Message ${foe}`} value={text} onChange={e => setText(e.target.value)} /><button className="btn" disabled={status !== 'connected'}>Send</button></form></div>{again && <div className="panel row between"><p>{again === 'me' ? 'Rematch offered. Waiting…' : `${foe} wants a rematch.`}</p>{again === 'them' && <button className="btn pri" onClick={rematch}>Play again</button>}</div>}</>} />;
}
