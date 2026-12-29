import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import VGame, { variantName } from './VGame';
import type { Link, VSetup } from './VGame';
import { copy, Seg, TcPicker } from '../components/ui';
import { newCode, openRoom } from '../lib/peer';
import type { Room, Status } from '../lib/peer';
import { initial, toFen, VARIANTS } from '../lib/variant';
import type { Color, VariantId } from '../lib/variant';
import { Named, publicName, YourName } from '../components/Named';
import { invite, inviter } from '../lib/name';
import { get } from '../lib/store';
import { play } from '../lib/sound';
interface Cfg { variant: VariantId; tc: string; host: Color; no: number; fen: string }
interface Save { cfg: Cfg; moves: string[]; clock?: { w: number; b: number }; over?: boolean; host: boolean; at?: number }
const key = (c: string) => `of-room-${c}`, load = (c: string): Save | null => { try { return JSON.parse(sessionStorage.getItem(key(c)) || 'null'); } catch { return null; } };
/** Clock as of now: time keeps running for the side to move even while a page is reloading. */
const running = (s: Save) => { if (!s.clock || !s.at || s.over || !s.moves.length) return s.clock; const c = { ...s.clock }, t = s.moves.length % 2 ? 'b' : 'w'; c[t] = Math.max(1, c[t] - (Date.now() - s.at)); return c; };
const keep = (c: string, s: Save) => sessionStorage.setItem(key(c), JSON.stringify(s)); const rnd = (): Color => (Math.random() < 0.5 ? 'w' : 'b');
export default function Friend() {
  const { code } = useParams(), [q] = useSearchParams(), from = inviter(q.toString()), nav = useNavigate(), [v, setV] = useState<VariantId>('standard'), [tc, setTc] = useState('10+0'), [side, setSide] = useState<Color | 'r'>('r');
  if (code) { const id = code.toLowerCase().replace(/[^a-z0-9]/g, ''), room = <RoomView key={id} code={id} from={from} />; return load(id) ? room : <Named key={id} from={from} title={from ? `${from} wants to play you` : 'A friend wants to play you'} join="Join the game">{room}</Named>; }
  const make = () => { const c = newCode(); keep(c, { cfg: { variant: v, tc, host: side === 'r' ? rnd() : side, no: 1, fen: toFen(initial(v)) }, moves: [], host: true }); nav(invite(`/friend/${c}`, get().settings.name)); };
  return <div className="page"><div className="head"><div><h1>Play a friend</h1><p>Create a game, send the link, and it starts when they open it. No accounts, no app, no excuses.</p></div></div><div className="panel stack" style={{ maxWidth: 780 }}><h3>Game</h3><Seg label="Variant" value={v} onChange={setV} options={[['standard', 'Standard'], ...VARIANTS.map(x => [x.id, x.name] as [VariantId, string])]} />{v !== 'standard' && <p className="mute small">{VARIANTS.find(x => x.id === v)?.blurb}</p>}<h3>Time</h3><TcPicker value={tc} onChange={setTc} /><h3>Your colour</h3><Seg label="Colour" value={side} onChange={setSide} options={[['w', 'White'], ['r', 'Random'], ['b', 'Black']]} /><YourName /><button className="btn pri" onClick={make}>Create link</button></div></div>;
}
function RoomView({ code, from }: { code: string; from: string }) {
  const nav = useNavigate(), first = useRef(load(code)), host = !!first.current?.host, [status, setStatus] = useState<Status>('starting'), [why, setWhy] = useState(''), [foe, setFoe] = useState((!host && from) || 'Friend'), [full, setFull] = useState(false), [setup, setSetup] = useState<VSetup | null>(null), [chat, setChat] = useState<{ me: boolean; t: string }[]>([]), [text, setText] = useState(''), [again, setAgain] = useState<'' | 'me' | 'them'>('');
  const st = useRef<Save | null>(first.current), room = useRef<Room | null>(null), inbox = useRef<((m: any) => void) | null>(null), ag = useRef(again); ag.current = again; const me = (c: Cfg): Color => (host ? c.host : c.host === 'w' ? 'b' : 'w');
  const open = (s: Save, tag = '') => { st.current = s; keep(code, s); setSetup({ variant: s.cfg.variant, mode: 'peer', me: me(s.cfg), tc: s.cfg.tc, fen: s.cfg.variant === 'standard' ? undefined : s.cfg.fen, start: s.moves, clock: running(s), key: `${s.cfg.no}-${tag}` }); };
  const sync = () => room.current?.send({ t: 'sync', cfg: st.current!.cfg, moves: st.current!.moves, clock: running(st.current!), name: publicName() });
  const next = () => { const c = st.current!.cfg; setAgain(''); open({ cfg: { ...c, no: c.no + 1, host: c.host === 'w' ? 'b' : 'w', fen: toFen(initial(c.variant)) }, moves: [], host: true }, 'new'); sync(); };
  useEffect(() => {
    const r = openRoom(code, host, { status: (s, w) => { setStatus(s); setWhy(w ?? ''); if (s === 'connected') { r.send({ t: 'hello', name: publicName(), moves: st.current?.moves ?? [], no: st.current?.cfg.no ?? 0 }); play('join'); } else if (s === 'lost' && st.current?.moves.length) play('gone'); }, message: m => {
      if (!m || typeof m !== 'object') return;
      if (m.name) setFoe(String(m.name).slice(0, 24));
      if (m.t === 'full') { setFull(true); r.close(); }
      else if (m.t === 'hello' && host) { const s = st.current!; if (m.no === s.cfg.no && Array.isArray(m.moves) && m.moves.length > s.moves.length && s.moves.every((x, i) => x === m.moves[i])) open({ ...s, moves: m.moves.map(String), at: Date.now() }, 'r' + Date.now()); else setSetup(x => { if (!x) open(s); return x; }); sync(); }
      else if (m.t === 'sync' && !host) { const s = st.current; if (!s || s.cfg.no !== m.cfg?.no || s.moves.length < m.moves.length) { if (![...VARIANTS.map(x => x.id), 'standard'].includes(m.cfg?.variant)) return; setAgain(''); open({ cfg: m.cfg, moves: m.moves.map(String), clock: m.clock, at: Date.now(), host: false }, s ? 'r' + Date.now() : ''); } else setSetup(x => { if (!x) open(s); return x; }); }
      else if (m.t === 'chat') { play('chat'); setChat(c => [...c.slice(-99), { me: false, t: String(m.text).slice(0, 300) }]); }
      else if (m.t === 'again') { if (ag.current === 'me') { if (host) next(); } else { play('notify'); setAgain('them'); } }
      else inbox.current?.(m);
    } }); room.current = r; return () => r.close();
  }, []);
  const url = location.origin + invite(`/friend/${code}`, host ? get().settings.name : from), link: Link = { send: m => room.current?.send(m), online: status === 'connected', foe, inbox };
  const rematch = () => { room.current?.send({ t: 'again' }); if (ag.current === 'them') { if (host) next(); } else setAgain('me'); };
  if (full) return <div className="page"><h1>This game already has two players</h1><p className="sub">Ask your friend for a new link, or start your own.</p><div><button className="btn pri" onClick={() => nav('/friend')}>Create a game</button></div></div>;
  if (!setup) return <div className="page solo" style={{ maxWidth: 620 }}><h1>{host ? 'Send this link to your friend' : from ? `Joining ${from}’s game` : 'Joining the game'}</h1>{host ? <><div className="row"><input type="text" readOnly value={url} aria-label="Game link" className="grow" style={{ width: 'auto' }} onFocus={e => e.target.select()} /><button className="btn pri" onClick={() => copy(url, 'Link copied')}>Copy link</button>{'share' in navigator && <button className="btn" onClick={() => navigator.share({ title: 'Chess?', url }).catch(() => {})}>Share</button>}</div><p className="sub">{variantName(first.current!.cfg.variant)}, {first.current!.cfg.tc === '0+0' ? 'no clock' : first.current!.cfg.tc}. Keep this page open: the game starts as soon as they join.</p></> : <p className="sub">{from || 'Your friend'} needs to have the game page open.</p>}<p role="status">{why || { starting: 'Setting up…', waiting: 'Waiting for your friend…', connected: 'Connected, starting…', lost: 'Looking for your friend…', error: 'Connection problem. Retrying…' }[status]}</p></div>;
  return <VGame key={setup.key} setup={setup} link={link} onExit={() => nav('/friend')} again={rematch} onState={(moves, _f, clock, end) => { const s = { ...st.current!, moves, clock, over: !!end, at: Date.now() }; st.current = s; keep(code, s); }} aside={<><div className="panel stack" style={{ gap: 8 }}><p className="small" role="status">{status === 'connected' ? <span className="ok">Connected to {foe}</span> : <span className="err">{why || 'Your friend disconnected. The game resumes when they come back.'}</span>}</p><div className="chat">{chat.map((c, i) => <div key={i}><b>{c.me ? 'You' : foe}</b> {c.t}</div>)}</div><form className="row" onSubmit={e => { e.preventDefault(); const t = text.trim(); if (!t) return; link.send({ t: 'chat', text: t }); setChat(c => [...c.slice(-99), { me: true, t }]); setText(''); }}><input className="grow" style={{ width: 'auto' }} type="text" maxLength={300} aria-label="Message" placeholder={`Message ${foe}`} value={text} onChange={e => setText(e.target.value)} /><button className="btn" disabled={status !== 'connected'}>Send</button></form></div>{again && <div className="panel row between"><p>{again === 'me' ? 'Rematch offered. Waiting…' : `${foe} wants a rematch.`}</p>{again === 'them' && <button className="btn pri" onClick={rematch}>Play again</button>}</div>}</>} />;
}
