import { COFFEE, MAKER, REPO } from '../lib/links';
import { useStore } from '../lib/store';
import { Icon } from './ui';
import Premium from './Premium';
import { Link } from 'react-router-dom';
import { track } from '../lib/stats';
const out = { target: '_blank', rel: 'noreferrer' }, to = (what: string) => ({ ...out, onClick: () => track('support_clicked', { what }) });
export const Cat = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.100.72-.23.720-.51v-1.78c-2.92.640-3.54-1.41-3.54-1.41-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.070-.64.070-.64 1.06.070 1.61 1.09 1.61 1.09.940 1.61 2.46 1.14 3.06.870.1-.68.370-1.14.670-1.41-2.33-.26-4.78-1.16-4.78-5.18 0-1.15.410-2.08 1.08-2.82-.11-.26-.47-1.33.100-2.77 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.580 1.44.220 2.51.110 2.77.670.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.380.32.710.96.710 1.94v2.88c0 .28.190.62.730.51A10.5 10.5 0 0 0 12 1.5z" /></svg>;
/** Closes every page: who made this, where the code is, and the only thing here that costs money. */
export default function Footer() {
  const sassy = useStore(s => s.settings.sass);
  return <footer className="foot"><div className="stack"><p>Made by <a href={MAKER} {...out}>Avilash</a>, so I can play as much as I want. No paywalls. No limits. No ads.</p><p className="small">Open source: <a href={REPO} {...to('star')}>star it</a>, <a href={`${REPO}/blob/main/CONTRIBUTING.md`} {...to('contribute')}>help build it</a> or <a href={`${REPO}/issues/new/choose`} {...out}>report a problem</a>. {sassy ? 'Coffee is the only thing here that costs money, and it is for me.' : 'Donations are optional and unlock nothing.'} Not affiliated with Chess.com or Lichess. <Link to="/fine-print">The fine print</Link>, such as it is.</p></div>
    <nav className="row" aria-label="About"><a className="btn sm" href={MAKER} {...out}><Icon n="user" />About me</a><a className="btn sm" href={REPO} {...to('star')}><Cat />GitHub</a><a className="btn sm" href={COFFEE} {...to('coffee')}><Icon n="cup" />Buy me a coffee</a><Premium /></nav></footer>;
}
export function OpenSource() { return <section className="open"><div className="stack"><h2>Built in the open</h2><p className="mute">Every line of this site is on GitHub. If it saved you a subscription, a star is how you say thanks. If something annoys you, open an issue, or fix it and become part of the story.</p></div><div className="row"><a className="btn pri" href={REPO} {...to('star')}><Icon n="star" />Star it on GitHub</a><a className="btn" href={`${REPO}/blob/main/CONTRIBUTING.md`} {...to('contribute')}>Contribute</a></div></section>; }
