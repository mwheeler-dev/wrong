# WG15–16 verification

Web release verification: 62 unit tests, production build, 208 web integration checks and 33 durable-delivery/session checks passed. Delivery checks use an injected transport against a disposable PostgreSQL database; they do not prove real Firebase delivery.

The inbox captures exercise empty and populated states with private QA fixtures. The final mark-all-read control uses white text on charcoal, correcting contrast observed in the populated capture. Prior reference comparisons and responsive checks are retained in ../wg12-14 and ../wg09-11.

| Approved reference | Route | Rendered evidence | Status |
| --- | --- | --- | --- |
| Charcoal Inbox, lime category icons, contextual actions | /notifications | inbox-empty.png; inbox-populated.png | Composition implemented; mark-all-read contrast corrected after capture |
| Calibration chart and confidence selection | /dashboard/calibration | ../../release/wg15-16/store/08-calibration.png | Rendered chart verified; all four confidence options supported |
| Gameplay and approved navigation | /play | ../../release/wg15-16/store/02-gameplay.png | Actual YES/80% selection, timer and lock action rendered |
| Share Studio | Contextual Share actions | ../../release/wg15-16/store/10-share-studio.png | Browser/native cancellation and PNG export checks retained |

Android build and lint passed in Actions run 51386891680. Five of six emulator checks passed; cold-start URL verification was corrected to await an actual string and assert the native intent. Rerun 51407784452 is pending; do not treat native verification as complete until it passes.

Production backup: 26a8ab69-7158-417d-8ecb-58037e437b4f, completed before additive schema changes. Reviewed SQL creates only new notification settings/device/delivery/lease tables, indexes and their foreign keys. Rollback retains these additive tables and restores the preceding web deployment.

External verification remains open: real FCM delivery in foreground/background/closed states; physical Android/iOS Safari checks; Play signing certificate association; final signed AAB with confirmed higher version code; Play publication. Push remains disabled until dedicated Firebase credentials are configured. Configuration and signing requirements are in ../../release/wg15-16/configuration.md.

Ten promotional images are internal drafts using actual application renders against a disposable QA database. The gameplay draft visibly contains a test question and is not approved for public listing; replace with an authorized real-content capture before publication. No store assets have been published.
