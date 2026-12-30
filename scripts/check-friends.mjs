// Friends and challenges, asked of a real database: who may see what, and what happens when two people do things at once.
// Usage: SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_KEY=<local anon key> node scripts/check-friends.mjs
// It makes accounts, so it only ever talks to a Supabase on this computer (npx supabase start).
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const URL_ = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321', KEY = process.env.SUPABASE_KEY; if (!['127.0.0.1', 'localhost'].includes(new URL(URL_).hostname)) throw new Error('This makes accounts, so it only runs against a local Supabase.'); if (!KEY) throw new Error('Set SUPABASE_KEY to the local anon key: npx supabase status');
const run = Date.now().toString(36), code = () => Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join(''), wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const open = [];
/** A signed-in player with a username nobody else in this run has. */
async function player(name = 'Test Player') {
  const c = createClient(URL_, KEY, { auth: { persistSession: false } }), email = `p${++n}-${run}@example.com`, { data, error } = await c.auth.signUp({ email, password: `local-${run}-${n}` }); if (error) throw error; open.push(c);
  const ask = async (f, a) => { const r = await c.rpc(f, a); if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.data; };
  const p = { c, ask, email, id: data.user.id, look: () => ask('social', { p_name: name }), get handle() { return p.h; } }; p.h = (await p.look()).me.handle; return p;
}
const pair = async () => { const [a, b] = await Promise.all([player('Ada'), player('Bob')]); await a.ask('befriend', { p_handle: b.h }); await b.ask('answer_friend', { p_handle: a.h, p_yes: true }); return [a, b]; };
const dare = (p, to, c = code()) => p.ask('challenge', { p_code: c, p_handle: to.h, p_variant: 'standard', p_tc: '10+0' }).then(said => ({ said, c }));
const has = (l, p) => l.some(x => x.handle === p.h);
const tests = {
  'a request is asked, accepted and announced once': async () => {
    const [a, b] = await Promise.all([player('Ada'), player('Bob')]); assert.equal(await a.ask('befriend', { p_handle: ` @${b.h.toUpperCase()} ` }), 'sent'); assert(has((await b.look()).asks, a)); assert(has((await a.look()).sent, b)); assert.equal((await a.look()).friends.length, 0);
    await b.ask('answer_friend', { p_handle: a.h, p_yes: true }); const s = await a.look(); assert.deepEqual([s.friends[0].handle, s.friends[0].online], [b.h, true]); assert(has(s.news, b)); assert.equal(s.sent.length, 0); await a.ask('noted', { p_handle: b.h }); assert.equal((await a.look()).news.length, 0); assert.equal((await b.look()).news.length, 0); assert.equal(await a.ask('befriend', { p_handle: b.h }), 'already');
  },
  'nobody can answer their own request': async () => { const [a, b] = await Promise.all([player(), player()]); await a.ask('befriend', { p_handle: b.h }); await a.ask('answer_friend', { p_handle: b.h, p_yes: true }); assert.equal((await a.look()).friends.length, 0); assert.equal(await a.ask('befriend', { p_handle: b.h }), 'sent'); assert.equal((await a.look()).friends.length, 0); },
  'two people asking each other at once become friends': async () => { const [a, b] = await Promise.all([player(), player()]); const r = await Promise.all([a.ask('befriend', { p_handle: b.h }), b.ask('befriend', { p_handle: a.h })]); assert.deepEqual(r.sort(), ['accepted', 'sent']); const [x, y] = await Promise.all([a.look(), b.look()]); assert(has(x.friends, b) && has(y.friends, a)); },
  'a declined request stays declined, and is not announced': async () => {
    const [a, b] = await Promise.all([player(), player()]); await a.ask('befriend', { p_handle: b.h }); await b.ask('answer_friend', { p_handle: a.h, p_yes: false }); assert(has((await a.look()).sent, b)); assert.equal((await b.look()).asks.length, 0);
    await a.ask('unfriend', { p_handle: b.h }); assert.equal((await a.look()).sent.length, 0); assert.equal(await a.ask('befriend', { p_handle: b.h }), 'sent'); assert.equal((await b.look()).asks.length, 0, 'asked again after a no');
    assert.equal(await b.ask('befriend', { p_handle: a.h }), 'accepted'); // the one who said no may still change their mind
  },
  'who is not there, and who is you': async () => { const a = await player(); assert.equal(await a.ask('befriend', { p_handle: a.h }), 'self'); for (const h of ['no_such_player', '', '%', '_', null]) assert.equal(await a.ask('befriend', { p_handle: h }), 'nobody'); },
  'a challenge is seen, answered, and answered only by its guest': async () => {
    const [[a, b], x] = await Promise.all([pair(), player()]), { said, c } = await dare(a, b); assert.equal(said, 'sent'); assert.deepEqual((await b.look()).calls.map(k => [k.code, k.handle, k.tc]), [[c, a.h, '10+0']]); assert.equal((await x.look()).calls.length, 0);
    await x.ask('answer_challenge', { p_code: c, p_yes: true }); await a.ask('answer_challenge', { p_code: c, p_yes: true }); await x.ask('drop_challenge', { p_code: c }); await b.ask('drop_challenge', { p_code: c }); assert.equal((await a.look()).out[0].status, 'sent');
    await b.ask('answer_challenge', { p_code: c, p_yes: true }); assert.deepEqual((await a.look()).out.map(o => [o.status, o.told]), [['accepted', false]]); assert.equal((await b.look()).calls.length, 0); await a.ask('noted', { p_code: c }); assert.equal((await a.look()).out[0].told, true);
  },
  'only friends can be challenged, and a code cannot be taken over': async () => { const [[a, b], [x, y]] = await Promise.all([pair(), pair()]); assert.equal((await dare(a, x)).said, 'stranger'); const { c } = await dare(a, b); assert.equal((await dare(x, y, c)).said, 'taken'); assert.deepEqual((await b.look()).calls.map(k => k.handle), [a.h]); for (const bad of [{ p_code: 'short' }, { p_variant: '<b>' }, { p_tc: 'soon' }]) await assert.rejects(a.ask('challenge', { p_code: code(), p_handle: b.h, p_variant: 'standard', p_tc: '10+0', ...bad })); for (const tc of ['0+0', '0.5+0', '15+10']) assert.equal(await a.ask('challenge', { p_code: code(), p_handle: b.h, p_variant: 'chess960', p_tc: tc }), 'sent'); },
  'one open challenge per friend, and one friend per game': async () => { const [a, b] = await pair(), k = await player('Kim'); await a.ask('befriend', { p_handle: k.h }); await k.ask('answer_friend', { p_handle: a.h, p_yes: true }); await dare(a, b); const { c } = await dare(a, b); assert.deepEqual((await b.look()).calls.map(x => x.code), [c]); await dare(a, k, c); assert.equal((await b.look()).calls.length, 0); assert.equal((await k.look()).calls[0].code, c); await a.ask('drop_challenge', { p_code: c }); assert.equal((await k.look()).calls.length, 0); },
  'ending a friendship ends its challenges': async () => { const [a, b] = await pair(); await dare(a, b); await b.ask('unfriend', { p_handle: a.h }); const [x, y] = await Promise.all([a.look(), b.look()]); assert.deepEqual([x.friends, x.out, y.friends, y.calls], [[], [], [], []]); assert.equal((await dare(a, b)).said, 'stranger'); },
  'closing the page shows, after a moment of grace': async () => { const [a, b] = await pair(); await b.ask('bye'); assert.equal((await a.look()).friends[0].online, true); await wait(10500); assert.equal((await a.look()).friends[0].online, false); await b.look(); assert.equal((await a.look()).friends[0].online, true); },
  'usernames': async () => { const [a, b] = await Promise.all([player('José'), player('王伟')]); assert.match(a.h, /^jose\d*$/); assert.match(b.h, /^player\d{4}$/); for (const h of ['ab', 'a b c', 'ünder', 'x'.repeat(21), '', null]) assert.equal(await a.ask('set_handle', { p_handle: h }), 'bad'); assert.equal(await a.ask('set_handle', { p_handle: b.h }), 'taken'); const h = `Q_${run}`.slice(0, 20); assert.equal(await a.ask('set_handle', { p_handle: '@' + h }), 'ok'); assert.equal((await a.look()).me.handle, h.toLowerCase()); },
  'the tables and helpers are shut': async () => {
    const [a, b] = await pair(), guest = createClient(URL_, KEY, { auth: { persistSession: false } });
    for (const c of [a.c, guest]) { for (const t of ['players', 'friendships', 'challenges']) { assert((await c.from(t).select('*')).error, t); assert((await c.from(t).delete().neq('told', 'x')).error, t); } for (const [f, v] of [['poke', { p_who: b.id }], ['make_player', { p_who: b.id, p_name: 'x', p_seen: new Date().toISOString() }], ['me_or_stop', {}], ['here', { p_seen: new Date().toISOString() }], ['tidy_name', { p_name: 'x' }]]) assert((await c.rpc(f, v)).error, `${f} can be called`); }
    for (const [f, v] of [['social', {}], ['bye', {}], ['befriend', { p_handle: a.h }], ['unfriend', { p_handle: a.h }]]) assert((await guest.rpc(f, v)).error, `a guest can call ${f}`);
    const all = JSON.stringify(await a.look()); for (const secret of [a.id, b.id, a.email, b.email, 'seen_at']) assert(!all.includes(secret), `${secret} is given away`);
  },
  'news travels at once, and only to its owner': async () => {
    const [[a, b], x] = await Promise.all([pair(), player()]), heard = { b: 0, spy: 0 }, join = async (p, id, k) => { await p.c.realtime.setAuth(); return new Promise(ok => { p.c.channel(`player:${id}`, { config: { private: true } }).on('broadcast', { event: 'poke' }, () => { heard[k]++; }).subscribe(s => { if (s !== 'CLOSED') ok(s); }); }); };
    const [mine, spy] = await Promise.all([join(b, b.id, 'b'), join(x, b.id, 'spy')]); assert.equal(mine, 'SUBSCRIBED'); assert.notEqual(spy, 'SUBSCRIBED', 'somebody else can listen in'); await wait(300); const t = Date.now(); await dare(a, b); while (!heard.b && Date.now() - t < 5000) await wait(25); assert(heard.b > 0, 'nothing was heard'); assert.equal(heard.spy, 0);
  },
  'an erased account leaves nothing behind': async () => { const [a, b] = await pair(); await dare(a, b); await b.ask('delete_account'); const s = await a.look(); assert.deepEqual([s.friends, s.out], [[], []]); },
};
let bad = 0; await Promise.all(Object.entries(tests).map(async ([k, f]) => { try { await f(); console.log('ok   ' + k); } catch (e) { bad++; console.log('FAIL ' + k + '\n' + e.stack); } })); for (const c of open) void c.realtime.disconnect(); process.exit(bad ? 1 : 0);
