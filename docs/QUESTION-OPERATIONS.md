# Question Operations Center

The authenticated /admin page is the editorial operations dashboard. The original
admin features are preserved at /admin/tools and the archive at /admin/archive.
No demo questions or demo scores are seeded.

- Drafts are persistent database records. Approve or reject after review;
  approved questions are scheduled with their actual publish date. Publishing a
  scheduled question uses the ordinary player visibility rules.
- The worker shares the web deployment and runs every 15 seconds. By default
  automated replenishment targets 20 draft/scheduled records and recommends
  release dates based on a daily target of 10. The worker generates at most five
  drafts and checks at most four due outcomes per automatic six-hour cycle.
  Manual generation/checks are separate bounded jobs. Failed or inconclusive
  checks remain visible; inconclusive checks can be retried after 24 hours.
- Source-backed evidence and question version are persisted. The worker never
  approves a draft, changes a prediction score, or resolves a question. An admin
  explicitly approves a recommendation before the transactional scoring path
  archives it and notifies players. Existing manually resolved questions stay
  in the archive, even if no historical evidence receipt was recorded.
- Automation can be paused in the center. QUESTION_OPS_DISABLED=true is an
  environment-level kill switch for AI jobs; the web app remains available.
  A configured OPENAI_API_KEY is required for generation and research.
  Existing generation prompts, scoring rules and player UI are unchanged.
- The worker records heartbeats, durable job results and editorial activity;
  interrupted jobs are marked failed rather than replayed silently.
