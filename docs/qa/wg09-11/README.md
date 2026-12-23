# Workgroups 09–11: review evidence

Scope: tasks 01–19 only. Workgroups 12–16 remain a subsequent batch. The additional app-wide interaction reference is included where controls already exist; timed prediction submission stays immediate.

Production baseline: `5bcccd880e3d518d3e57790e1425de9f723e5605` / Railway deployment `44bc7bbd-5427-4a06-aaa1-16f76b7e3c56`. Branch: `experience/wg09-11`. The owner accepted the preview and explicitly authorized production release in this conversation.

Preview: https://wrong-wg09-11-preview-production.up.railway.app . Dedicated app service `038d112e-6c28-447e-a74d-4342825f4aad`; separate database service `80db755f-dc75-47c3-9208-1b2b2bd6ab6c` (`wrong_preview_wg09_11`). No production credentials or user records copied. A guarded seed script creates explicitly labeled QA accounts and sample calls only when WRONG_PREVIEW=true and the database path is exactly /wrong_preview_wg09_11. The production pre-deploy command does not run that script. Preview banner identifies isolation. The database name is separately configured; production credentials, database binding and pre-deploy commands are unchanged. The release adds an `/about` health check with a 300-second timeout.

Preview sign-in for populated states: `player@preview.invalid` / `WrongPreview-09-11!`. This is a public test-only account with synthetic records. Do not enter personal information in the test account. Other test identities use the `preview_` prefix.

## Preservation review

No Prisma schema, migration, prediction-scoring, daily-cap, authentication, session or round-token change. Approved bottom navigation source is unchanged. Timer change is CSS only. Rivalry result copy now compares the two earned scores for head-to-head outcomes instead of incorrectly assuming factual correctness equals a matchup victory. Written reflection removal belongs to WG12; historical notes have not been deleted.

## Visual acceptance matrix

Only the designed application component inside each uploaded screenshot is a reference; phone status bars and ChatGPT chrome are excluded. Illustrative numbers are replaced with isolated QA fixture records, never seeded into production. Captures below are QA evidence, not store promotional images.

| Uploaded reference | Actual route/component | Capture | Verification |
|---|---|---|---|
| Boards hero, podium and player-row screenshots | `/leaderboards` | [boards-populated.png](boards-populated.png) | Reviewed: black hero, lime winner, native rows; two real fixture ranks, no invented third player |
| Empty Boards podium screenshot | `/leaderboards` with no matching calls | [boards-empty.png](boards-empty.png) | Reviewed: dashed 2/1/3 podium, headline and contextual call action |
| Interactive introduction screenshot: final practice result | `/play` first visit | [onboarding-3.png](onboarding-3.png) | Reviewed: three-step progress, trophy, practice result and replay; shared reasoning controls retained |
| Compact daily entrance screenshot | `/play` returning account | [daily-entrance.png](daily-entrance.png) | Reviewed: actual daily count, progress ring, Continue and instructions access |
| Edge Race (no separate chart screenshot supplied in this batch) | `/leaderboards?view=race` | [edge-race.png](edge-race.png) | Real cumulative values and keyboard-selectable points; owner accepted this preview composition for release; an earlier separate reference was not supplied |
| Streak lifecycle reference: dormant / heating up / on fire | `/dashboard` | [streak.png](streak.png) | Vertical flame/count/state composition matched to reference; progress, weekly participation and personal best retained. Final rendered capture reviewed; device motion remains open |
| Friends reveal (the supplied Friends screenshot stops before the reveal design) | `/play/round` after own call | [reveal.png](reveal.png) | Own-call gate and reasoning workflow verified; owner accepted the preview for release; no separate full reveal reference was supplied |
| Additional ten-transition reference | Existing controls across routes | Browser workflows | Implemented globally with reduced-motion/coarse-pointer safeguards; release checks cover keyboard, emulated touch and reduced motion; physical native review remains a documented device-testing limit |

## Verification results

- 53 unit tests pass, including shared ranks, negative-score gaps, unknown history and local-day participation.
- Optimized Next.js build, lint and TypeScript checks pass.
- 142 isolated PostgreSQL/browser integration checks pass on `1650d55`, including zero uncaught client exceptions. See [integration.log](integration.log), [unit-tests.log](unit-tests.log), and [build.log](build.log).
- Preview fixture refusal checks pass for both a disabled preview flag and a mismatched database name. Railway logs confirm initialization only in the isolated preview.
- Browser QA found and corrected a four-pixel pending-carousel overflow and an SVG-title hydration mismatch in Edge Race. Final run includes an account with an actual pending call.
- The duplicate-username SQL rejection in the integration log is intentional: concurrent claims must yield one success and one HTTP 409.
- Screenshot captures include the unchanged fixed bottom navigation at its viewport position; content underneath is scrollable.

## Verification boundaries

Automated browser checks run in Chromium at mobile and desktop sizes, with isolated PostgreSQL fixtures. PNG files generated by the browser were checked at 1080×1350 and 1080×1920. The release-candidate preview deployment `d427e856-ac84-460a-ae71-eabc02fec677` reached SUCCESS.

Desktop emulation is not a physical iOS Safari or Android Capacitor device test. Native bridge helpers remain intact, but real haptics require an actual device. Push delivery and store release are outside this batch. Owner preview review and production approval are recorded.

## Release and rollback

This batch has no database migration. Pre-release verification confirmed the production service still runs the baseline commit and the source follows main. A fresh Railway snapshot, `8d0d8903-1002-4ad6-807d-472e21463593` (1129 MB, retained until deleted), completed before release. Railway restore uses that snapshot on the production database volume; no restore was performed against live user data. The previous deployment is not a data backup. Rollback is an app-source redeployment to the known baseline, with the production database preserved. Do not run preview fixture initialization against production. The integration runner hardcodes a loopback test database and does not read production database credentials.

## Release closeout

The owner approved the preview and requested WG09–11 be made live. The final release passes explicit keyboard, emulated-touch, reduced-motion and 320/390/768/1440-pixel navigation checks, including content clearance above the fixed navigation. The insufficient-evidence calibration label now says “Early evidence” rather than incorrectly claiming to be loading. No analytical formula changed. Production deployment and smoke-test results are recorded in PR #3 after the release settles.
