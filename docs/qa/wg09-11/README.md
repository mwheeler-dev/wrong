# Workgroups 09–11: review evidence

Scope: tasks 01–19 only. Workgroups 12–16 remain a subsequent batch. The additional app-wide interaction reference is included where controls already exist; timed prediction submission stays immediate.

Production baseline: `5bcccd880e3d518d3e57790e1425de9f723e5605` / Railway deployment `44bc7bbd-5427-4a06-aaa1-16f76b7e3c56`. Branch: `experience/wg09-11`. No production deployment is authorized by this batch.

Preview: https://wrong-wg09-11-preview-production.up.railway.app . Dedicated app service `038d112e-6c28-447e-a74d-4342825f4aad`; separate database service `80db755f-dc75-47c3-9208-1b2b2bd6ab6c` (`wrong_preview_wg09_11`). No production credentials or user records copied. A guarded seed script creates explicitly labeled QA accounts and sample calls only when WRONG_PREVIEW=true and the database path is exactly /wrong_preview_wg09_11. The production pre-deploy command does not run that script. Preview banner identifies isolation. The database name is separately configured; production app service and source remain unchanged.

Preview sign-in for populated states: `player@preview.invalid` / `WrongPreview-09-11!`. This is a public test-only account with synthetic records. Do not enter personal information in the test account. Other test identities use the `preview_` prefix.

## Preservation review

No Prisma schema, migration, prediction-scoring, daily-cap, authentication, session or round-token change. Approved bottom navigation source is unchanged. Timer change is CSS only. Rivalry result copy now compares the two earned scores for head-to-head outcomes instead of incorrectly assuming factual correctness equals a matchup victory. Written reflection removal belongs to WG12; historical notes have not been deleted.

## Visual acceptance matrix

Only the designed application component inside each uploaded screenshot is a reference; phone status bars and ChatGPT chrome are excluded. Illustrative numbers are replaced with isolated QA fixture records, never seeded into production. Captures below are QA evidence, not store promotional images.

| Uploaded reference | Actual route/component | Capture | Verification |
|---|---|---|---|
| IMG_8805 / IMG_8806: Boards hero, podium and player rows | `/leaderboards` | `boards-populated.png` | Pending rendered comparison |
| IMG_8807: intentionally empty podium | `/leaderboards` with no matching calls | `boards-empty.png` | Pending rendered comparison |
| IMG_8808: interactive introduction, final practice result | `/play` first visit | `onboarding-3.png` | Pending rendered comparison |
| IMG_8809: compact daily entrance | `/play` returning account | `daily-entrance.png` | Pending rendered comparison |
| Earlier approved Edge Race | `/leaderboards?view=race` | `edge-race.png` | Pending rendered comparison |
| Streak lifecycle reference: dormant / heating up / on fire | `/dashboard` | `streak.png` | Pending rendered comparison |
| Earlier approved Friends reveal | `/play/round` after own call | `reveal.png` | Pending rendered comparison |
| Additional interaction reference IMG_8740 | Existing controls across routes | Browser workflows | Pending interaction verification |

## Verification boundaries

Automated browser checks run in Chromium at mobile and desktop sizes, with isolated PostgreSQL fixtures. Desktop emulation is not a physical iOS Safari or Android Capacitor device test. Native bridge helpers remain intact, but real haptics require an actual device. Push delivery and store release are outside this batch. Production release requires owner review and explicit approval after the preview.

## Release and rollback

This batch has no database migration. Before any later production release, confirm the production volume backup and restore procedure and the exact current service commit. The previous deployment is not a data backup. Rollback is an app-source redeployment to the known baseline, with the production database preserved. Do not run preview fixture initialization against production. The integration runner hardcodes a loopback test database and does not read production database credentials.
