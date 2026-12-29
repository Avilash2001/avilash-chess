# Security

Please do not open a public issue for a security problem.

Use [**Report a vulnerability**](https://github.com/Avilash2001/avilash-chess/security/advisories/new) on the Security tab instead. Say what you found, how to reproduce it, and what somebody could do with it.

Most useful places to look: anything that lets one player read or change another player's saved progress (`supabase/migrations`, `src/lib/account.ts`), and anything a friend game or a shared link can make the other person's browser do (`src/lib/peer.ts`, `src/pages/Friend.tsx`, `api`).

The Supabase key in the source is the publishable one and is meant to be public. Row level security is what protects the data. Please test against your own Supabase project rather than the live one.

Friend games are peer to peer, so nothing stops a friend from using an engine. That is known, and is between you and your friend.
