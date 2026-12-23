# WG12–14 verification

Final application commit: `522cdeb05a3ef01adec6f4ea947546ad57452863`. The build and all 171 integration checks were rerun successfully after the Squad HQ correction.

All images here are actual browser renders or actual PNG exports from the disposable local `wrong_test` database. The named QA players and statistics are test fixtures, never production records. The preview uses its own dedicated database and checks its name before schema operations.

## Executed checks

- Production Next.js build passed.
- 58 unit tests passed, including calibration gaps, sample thresholds and personality consent.
- 171 integration checks passed, including existing scoring, server authorization, concurrency, navigation, mobile layouts, historical-note retention, four confidence levels, all six promotion dialogs and PNG exports.
- Android compile/lint and four Android 15 emulator tests passed: https://github.com/mwheeler-dev/wrong/actions/runs/51359507554 . Tests cover real PNG saving and cancellation of save/share pickers.
- PNG header dimensions verified: Feed 1080 × 1350; Story 1080 × 1920. Username-hidden export verified against the same SVG source used for PNG generation.
- Preview database guard accepts the dedicated preview name and rejects a production database name.

## Visual acceptance matrix

| Approved reference | Implemented route | Rendered evidence | Review |
| --- | --- | --- | --- |
| You identity hierarchy | `/dashboard` | [you.png](you.png) | Charcoal composition, black identity hero, lime record, collection and destination icons corrected and reviewed. Fixture intentionally exercises an oversized achievement collection. |
| Calibration | `/dashboard/calibration` | [calibration-80.png](calibration-80.png) | Black/lime chart, perfect reference, actual 53/67/64 points, active halo, −16 pp gap reviewed. Mobile axes enlarged. Four confidence cards wrap to two columns on narrow screens. |
| Share Studio | Sharing actions | [share-studio.png](share-studio.png) | Story selection, appearance and identity controls rendered. Capture shows a scrolled dialog; controls remain reachable by scrolling. |
| Feed poster | Sharing actions | [export-feed.png](export-feed.png) | Actual exported PNG, separate 4:5 composition, complete metric/punchline and wordmark. |
| Story adaptation approved in chat | Sharing actions | [export-story.png](export-story.png) | Actual exported 9:16 PNG, separately composed with approved poster vocabulary. |
| Identity control | Sharing actions | [export-hidden-identity.png](export-hidden-identity.png) | Actual PNG exported after disabling username and selecting lime. |
| Weekly Showdown | `/recap` | [weekly-showdown.png](weekly-showdown.png) | Real-data fixture recap, alternating poster slides, progression and sharing. |
| Six distinction ceremonies | `/distinctions` | [0](promotion-0.png), [1](promotion-1.png), [2](promotion-2.png), [3](promotion-3.png), [4](promotion-4.png), [5](promotion-5.png) | Six authored insignia/motion structures rendered; previews explicitly award nothing. Reduced-motion capture verifies final readable state. |

Squad HQ live verification: `/teams/wg12-preview-squad` was inspected after successful preview deployment `25536a33-704d-40db-a670-8b96f47b8539`. The identity, stats and lineup now share the approved ink composition, with clock/check participation rings. Dormant, partial and completed ring renders passed targeted checks.

## Release limits

Production has not been deployed or approved for this bundle. PR: https://github.com/mwheeler-dev/wrong/pull/4 . Android verification uses an emulator, not a physical-device matrix; iOS Safari and installed Android lifecycle checks still require device verification. No store publication or signed release is claimed. Full visual acceptance of every social/team populated and insufficient-data state is still being completed; this evidence does not mark all 55 master tasks complete.
