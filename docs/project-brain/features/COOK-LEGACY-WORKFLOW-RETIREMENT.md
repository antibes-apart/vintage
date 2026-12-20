# Retired fixed-date Cook SEO workflows

These files were removed from the current Cook repository branch only. Git history, existing GitHub Actions runs/logs and their original retention, provider/private receipts, credentials, reusable scripts and tests, and all Apart Antibes files/automation are unchanged.

- `seo-cron-heartbeat.yml`: provider-free fixed December 20 heartbeat; already manually disabled. Historical [run 50550879185](https://github.com/antibes-apart/vintage/actions/runs/50550879185), no one-to-one inferred cron trigger delay.
- `seo-opportunity-gsc-schedule-once.yml`: manually disabled fixed December 19 native integration test. [Run 50547367864](https://github.com/antibes-apart/vintage/actions/runs/50547367864) did not pass its scheduled UTC guard. The reusable parsing/guard fixtures stay. The specific clock-locked helper is addressed below.
- `seo-opportunity-dataforseo-live-20261220.yml`: consumed first attempt [50622404626](https://github.com/antibes-apart/vintage/actions/runs/50622404626); its authorized December 20 UTC window is closed.
- `seo-opportunity-dataforseo-private-20261220.yml`: consumed first attempt [50625743161](https://github.com/antibes-apart/vintage/actions/runs/50625743161); its authorized December 20 UTC window is closed. Encrypted historical artifact/retention unchanged.

The dated names are not referenced by any retained workflow and are not Stage 1 proposal, Stage 2 protected/read-only handoff, or Stage 3 reporting dependencies. Keep the existing proposal, stand-alone and combined GSC/private report and replay, observer/fixture, sandbox/storage smoke, deployment, tests, and inventory workflows. The historic combined report's old live subpath remains separately date/create-once guarded and is not qualified for new spending; its useful report history does not make an active alternative paid issuer.

The cleanup itself does **not** prove independent account-wide pending exposure, exclusive credential custody, protected runtime approval, or a real shared-ledger reservation. Both production paid switches remain disabled. No provider request, configuration, funding or active schedule changed.

## Follow-up: orphaned December 19 native helper

Remove only the former native workflow’s dedicated `scheduled_gsc_once.py` and `test_scheduled_gsc_once.py`. The implementation admits only the fixed 19 Dec 2026 19:20–19:50 UTC window and first native run; the now-removed workflow was its sole runtime caller. Its test imported only that implementation. The current workflow and source reference check rejects a revived import, including from a general fixture workflow. The old implementation and test remain recoverable in Git history, alongside the historical blocked run above. The currently maintained workflow/adapter tests still cover first attempts, window/slot guards, paid cost, data minimization, and ambiguity without retries.

All 15 current workflows remain unchanged. Preserve both current dated trial/normal slots, the Monday GSC producer, paid runtime's disabled configuration, all shared modules and reusable tests, historical combined source/report support, CAS/storage rehearsals, provider sandbox and GSC checks, GitHub Pages and associated monitoring. Active review and confirmation wakes keep their existing references. Do not remove historical reports, claims, ledgers, GitHub run evidence, credentials, permissions, or any Apart Antibes component. No provider request, schedule, or funding action is part of this cleanup.
