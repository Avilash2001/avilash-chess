import { search } from './variant';
self.onmessage = e => { const { id, state, ms, depth } = e.data; self.postMessage({ id, move: search(state, ms, depth) }); };
