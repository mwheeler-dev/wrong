# WG15–16 verification

Web release verification: 62 unit tests, production build, 208 web integration checks and 33 durable-delivery/session checks passed. Delivery checks use an injected transport against a disposable PostgreSQL database; they do not prove real Firebase delivery.

The inbox captures exercise empty and populated states with private QA fixtures. The final mark-all-read control uses white text on charcoal, correcting contrast observed in the populated capture. Prior reference comparisons and responsive checks are retained in ../wg12-14 and ../wg09-11.

| Approved reference | Route | Rendered evidence | Status |
| --- | --- | --- | --- |
| Charcoal Inbox, lime category icons, contextual actions | /notifications | inbox-empty.png; inbox-populated.png | Composition implemented; mark-all-read contrast corrected after capture |
| Calibration chart and confidence selection | /dashboard/calibration | ../../release/wg15-16/store/08-calibration.png | Rendered chart verified; all four confidence options supported |
| Gameplay and approved navigation | /play | ../../release/wg15-16/store/02-gameplay.png | Actual YES/80% selection, timer and lock action rendered |
| Share Studio | Contextual Share actions | ../../release/wg15-16/store/10-share-studio.png | Browser/native cancellation and PNG export checks retained |

Android compile, lint and all six emulator checks passed in [Actions run 51409286595](https://github.com/mwheeler-dev/wrong/actions/runs/51409286595). The cold-start check asserts the retained native intent and exact App.getLaunchUrl response across remote document navigation. PR6 contains the test-only correction; application runtime code is unchanged.

Web production release 8cbc4c822d524cddff2b2fc6ad705d66a6c227bd deployed successfully as Railway deployment d115caab-dbfc-4396-8c61-ac99ec2249a6. Production smoke: /about and login return URL HTTP200, no preview banner; /api/notifications/devices HTTP200 with configured:false, signedIn:false, pushEnabled:false; assetlinks HTTP200 with empty association list until certificate configuration. Worker logs confirm configured:false, sent:0.

Production backup: 26a8ab69-7158-417d-8ecb-58037e437b4f, completed before additive schema changes. Reviewed SQL creates only new notification settings/device/delivery/lease tables, indexes and their foreign keys. Rollback retains these additive tables and restores the preceding web deployment.

External verification remains open: real FCM delivery in foreground/background/closed states; physical Android/iOS Safari checks; Play signing certificate association; final signed AAB with confirmed higher version code; Play publication. Push remains disabled until dedicated Firebase credentials are configured. Configuration and signing requirements are in ../../release/wg15-16/configuration.md.

Ten promotional images are internal drafts using actual application renders against a disposable QA database. The gameplay draft visibly contains a test question and is not approved for public listing; replace with an authorized real-content capture before publication. No store assets have been published.
