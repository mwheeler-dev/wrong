# WG01–WG07 implementation release

The user authorized implementation and production deployment on December 9, 2026. Uploaded approved screenshots govern appearance; later refinements supersede earlier conflicting concepts. Public and authenticated states use actual records or explicitly labeled public examples.

| Workgroup | Implemented surfaces |
| --- | --- |
| WG01 | Public homepage, native question/confidence demo and reasoning, centered Edge outcomes, competition and Thinking Profile examples, signup continuity |
| WG02 | Mutual friend requests, search, expiring/revocable invitation links and local QR generation, blocks, participation rings, player cards, Friends board, aggregate privacy preferences, post-call reveal, contextual Around You, weekly recap |
| WG03 | Post-reasoning challenges, exact-question return, challenge hub, persistent shared-call rivalry records, Battleground, resolution views, timeline, best-of-3/7/15 series with category selection, aggregate fingerprint comparison, gestures, monthly/lifetime chapters |
| WG04 | Solo/Duos/Squads, separate size divisions, captain invitations, season roster snapshots, duo/squad HQ, shared Edge, lineup and nudges, full-roster reveals, team series, enduring series histories, category intelligence, eight permanent squad honors, weekly recap, 80 deterministic editorial concepts with five authored variants each |
| WG05 | Six gated current ranks, dated rank events, escalating promotion animation, permanent badge shelf and expandable collection, unique descriptions, rank/record sharing, completed-season team championships, individual honors, Founding Class 2026 edition |
| WG06 | Approved About, FAQs and How to Play, contextual native loading, actionable empty states, reduced motion, notification inbox, independent 4:5/9:16 PNG exports |
| WG07 | Authenticated daily home, real activity and resolutions, approved white sticky Home/Play/Boards/Leagues/You navigation and active lime icon treatment, sticky secondary menu, Boards scope/period/view controls, Leagues season views, persistent signed sessions with revocation |

## Rules and privacy

- Existing prediction rows and confidence scoring remain the source of personal Edge. Concurrent submissions serialize against the user row before checking the existing per-timezone daily allowance. Closed/resolved/unpublished questions reject new calls.
- Rivalries count each shared question once; higher actual earned Edge wins and equal Edge draws. Series use calls made after acceptance and before the entry deadline, ordered by resolution time then question ID; draws do not advance decisive wins.
- Monthly competition uses UTC. Teams compete only with the same roster size. One duo and one squad per player per month; rosters lock for the month. Full-roster questions answered after joining supply team Edge; there is no duplicate personal award.
- Both directions of blocking are independent. Friendship, own-answer reveal gates, team membership, invitation validity, preferences, and nudge limits are checked on the server. No social endpoint includes private names, emails, or written reflection text.
- Thinking and milestone sharing are opt-in. Negative squad cards are private to the subject and require that subject's teasing preference. Missing evidence suppresses a scenario. Editorial copy never calls an AI or external generation API.
- Season championships require a closed, fully settled competition and at least ten shared questions. Tied leaders share the title. Event edition concepts remain inactive until explicit windows and criteria exist; expired exact editions are never reissued.

## Validation

- Production Next.js build and TypeScript passed.
- 49 unit tests passed, including concealment/series/rank/UTC/redirect and editorial registry checks.
- 75 isolated PostgreSQL integration/browser checks passed: friendship transitions, bilateral blocks, concealed calls, expired/revoked links, duplicate challenges, roster capacity, deduplicated nudges, series acceptance, concurrent daily-cap enforcement, closed-call rejection, idempotent resolution notifications, account deletion, session revocation, populated route rendering, mobile horizontal overflow, 100-badge expansion, browser errors, and PNG downloads.
- Feed PNG verified at 1080×1350; story PNG at 1080×1920. Preview and export use the same SVG composition, without stretching text.
- Populated 390px mobile screenshots and a 1440px desktop render captured in isolated QA. Public pages retain explicitly marked illustrative values; real player records are never filled with simulated activity.
- Two existing test expectations were obsolete on the original main branch: the removed “Illustrative split” source label and the pre-audience-refinement equal category mix. Updated these tests to the already-approved behavior without changing production generation logic.

Run `npm test`; after `npm run build`, run `npm run test:integration`. The integration helper starts its own local PostgreSQL database and uses fixture accounts only; it never reads production credentials. Set BROWSER_QA=0 only to omit browser checks.

## Release and rollback

Railway project Wrong. MVP, service wrong, production environment; source is mwheeler-dev/wrong main. Existing pre-deploy command prepares usernames and runs Prisma db push. The reviewed migration is additive: new tables and a defaulted sessionVersion column; no existing data deletion or column removal. Roll back application code to the prior successful deployment if needed, retaining additive tables/columns.

Native push delivery, Play Console publication, Android signing/app-link association verification, and store marketing artifacts are WG08 release tasks. The existing Android shell loads the production URL, so web updates are delivered through this deployment. Event edition concepts without a configured real event remain explicitly inactive.
