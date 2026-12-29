// Things that happen anywhere on the site, for the parts of it that are alive. Sounds announce them, even when muted.
type Hear = (name: string) => void; const ears = new Set<Hear>();
export const omen = (name: string) => ears.forEach(f => f(name));
export const onOmen = (f: Hear) => { ears.add(f); return () => { ears.delete(f); }; };
