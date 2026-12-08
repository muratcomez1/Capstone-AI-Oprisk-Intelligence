# MVP Documentation — AI Operational Risk Intelligence

Project 5, Round 2 · setup, screenshots and test results

## Setup steps (importing this MVP into an n8n instance)

1. **Create the data table.** In n8n, create a Data table named `risk_feed` with the
   columns listed in `Risk Dashboard` workflow's "Get risk_feed rows" node (or see the
   column list inside `Risk Intelligence (live).json`'s "Save to risk_feed" node
   schema): `ticket_key, source, work_type, created, summary, department,
   loss_amount_eur, risk_id, risk_ids, process_id, confidence, reasoning, root_cause,
   affected_system, severity, due_date, driver, taxonomy_fit, new_risk_candidate,
   scenario, likelihood, impact, stress_factor, evidence_quote, evidence_ok,
   needs_review, review_reason, generated_by, model, prompt_version`.
2. **Set up credentials.** Add a Jira Software Cloud credential (read access to the
   `OPRISK` project) and an OpenAI API credential. Neither credential's secret value
   is stored in this repository -- only the credential *names* appear in the workflow
   JSON files.
3. **Import Part A** (`Risk Intelligence (live).json`): Jira Trigger -> Prepare
   Tickets -> Redact personal data -> Past or Future (switch) -> AI: tag + root cause
   / AI: emerging risk scout -> Check AI output -> Save to risk_feed. Attach the Jira
   and OpenAI credentials to their respective nodes, then activate the workflow.
4. **Import Part B** (`build_dashboard.js` as the Code node inside a workflow:
   Webhook -> Data table "get rows" (risk_feed) -> Code (paste in
   `build_dashboard.js`) -> Respond to Webhook). Activate it; the Webhook node's URL
   is the dashboard's live address.
5. **Test before relying on it.** Run `node test_harness.js risk_feed.json
   build_dashboard.js dashboard.html` locally first (see Test results below) to
   confirm the dashboard code runs against your data shape before wiring it to a live
   webhook.

## Screenshots

Captured from a local render of the dashboard (see Test results below for how these
were produced), stored in `docs/screenshots/`:

- `docs/screenshots/dashboard_full.png` -- the full dashboard with a populated
  `risk_feed` (all three layers: loss trend and live feed, alert rules, forward-looking
  tags and stress estimate)
- `docs/screenshots/dashboard_top.png` -- the top of the page (KPI tiles and loss
  trend)
- `docs/screenshots/dashboard_empty_state.png` -- the dashboard's empty state,
  rendered with no rows in `risk_feed`

**These are local test-script renders, not screenshots of the live n8n-hosted
webhook.** They show exactly what `build_dashboard.js` produces, but they were
captured by opening the script's HTML output directly in a browser, not by hitting
the live n8n webhook URL. This distinction matters for anyone reviewing this project:
the dashboard's logic is demonstrated here, but the live deployment's current
on-screen wording may differ slightly if the n8n-hosted copy of the Code node lags
behind this repository's `build_dashboard.js` (see Known limitations in the README).

## Test results

Run locally against this repository's own files, not against n8n:

```
node test_harness.js risk_feed.json build_dashboard.js dashboard.html
items: 1   html length: 28800
```

This confirms `build_dashboard.js` runs end-to-end against a 133-row `risk_feed`
sample without throwing, and produces a single ~28.8 KB self-contained HTML page (no
external CDN dependency, per the architecture description in the README). The
rendered output includes a "Waiting for human review" tile, confirming the
`needs_review` flag from Part A's validation step flows through to the dashboard as
intended.

This is a local script test, not a test of the live n8n deployment -- it checks that
the Code node's logic is sound given a `risk_feed`-shaped input, not that the
currently-deployed n8n workflow matches this file byte for byte. Treat it as a unit
test of the dashboard logic, not as evidence of the live system's current output.
