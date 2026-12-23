# Data Safety review draft — owner confirmation required

This is an engineering inventory for the Play Console questionnaire, not a submitted declaration. Verify production practices and all configured third-party services before submission.

- Account data: private name, email, password hash, public username; used for account functionality. Passwords are hashed; sessions use secure HTTP-only cookies in production.
- App activity: predictions, confidence, structured reasoning, resolved results, competitive records, friendships, teams, settings and earned honors. Public/relationship views follow application privacy and authorization rules.
- Legacy written notes remain securely stored until an explicit retention decision; hidden player UI does not erase historical data.
- Push: optional device registration token, account/session binding, delivery state and notification preferences. Firebase Cloud Messaging processes delivery tokens and minimal competitive notification text only after activation. A token is not exposed through public APIs or logs. Account deletion cascades device-token removal.
- Native image sharing: user-generated PNG is passed to the system share sheet or user-selected save location. The user selects the destination. No broad file-storage permission is added.
- Analytics, advertising, purchases and other data uses: do not answer from this document alone. Audit current deployed integrations before declaring any category absent.
- Encryption in transit: production HTTPS; maintain backend/database transport settings. Do not claim end-to-end encryption.
- Deletion: in-app account deletion and the existing public Delete Account destination remain available. Verify any backup retention statement against actual infrastructure policy.

External Firebase processing may require updating the public Privacy policy before enabling FCM. Final declarations and store publication require owner review.
