import { useLoading } from '../lib/loading';
/** Says what is being fetched, and what to do when it does not arrive. Sits above the page and never in the way of a tap. */
export default function Loading() {
  const all = useLoading(), bad = all.find(t => t.failed), t = bad ?? all[0]; if (!t) return null;
  if (bad) return <div className="loading bad" role="alert"><p>{bad.failed!.why}</p><button className="btn sm pri" onClick={bad.failed!.retry}>Try again</button></div>;
  return <div className="loading" role="status"><p>{t.what}{t.part !== null && <span className="num" aria-hidden="true"> {Math.round(t.part * 100)}%</span>}</p><i style={{ transform: `scaleX(${t.part ?? 0.15})` }} /></div>;
}
