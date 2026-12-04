# AI Operational Risk Intelligence — Ironhack AI Bootcamp Capstone (Project 5)

## What this is

An AI-assisted operational risk intelligence system for a fictional payment-services
fintech, built on a real Basel operational-risk taxonomy (7 Level-1 categories, ~39
Level-3 risk IDs, 12 fixed processes). It turns loss-event tickets, audit findings and
control reviews into a live, auto-updating dashboard with three layers:

- **What happened** — loss trend, live ticket feed, loss breakdown by Basel category and risk ID
- **What is happening now** — six deterministic alert rules (concentration, recurring
  risk, systemic pattern, early-warning score, control gap, RCSA blind spot) plus
  deterministic, keyword-overlap root-cause clustering across ticket free text
- **What might happen next** — forward-looking risk tags and a stress-loss estimate per
  risk ID

## Architecture

**Part A — ingestion and tagging (n8n, live).**
Jira tickets (loss events, audit findings, regulatory changes) trigger an n8n workflow.
An AI step reads each ticket's free text and tags it against the Basel taxonomy
(risk category, process, forward-looking driver, severity). A validation step checks
the AI's output before it is written to the `risk_feed` n8n data table, so a bad tag
affects one row, not the dashboard's logic.

**Part B — dashboard (n8n Code node + Webhook, live).**
A Webhook triggers an n8n Code node (`build_dashboard.js`) that reads `risk_feed`,
runs the six alert rules and the stress-loss estimate (both plain arithmetic, not AI),
runs keyword-overlap clustering on root-cause text (deterministic, not an LLM call),
and returns a single self-contained HTML page via a Respond to Webhook node. The page
uses inline SVG charts (bar, donut, horizontal bar) so it renders with no external
CDN dependency, since webhook responses are served in a sandboxed iframe.

## Where AI is used, and where it deliberately isn't

| Component | AI or rule-based | Why |
| --- | --- | --- |
| Ticket tagging (risk category, driver, severity) | AI | Reads unstructured ticket text — a rule can't do this |
| Root-cause clustering | Rule-based, deterministic (keyword overlap, no LLM call) | Finds cross-category patterns in free text that structured fields can't surface |
| Six alert rules (concentration, recurring, systemic, early-warning, control gap, RCSA blind spot) | Rule-based, deterministic | Needs to be auditable and reproducible, not a model's judgment call |
| Stress-loss estimate | Rule-based, pure arithmetic (λ × multiplier × horizon × P90 historical loss) | Same reason — a risk estimate should be checkable by hand |

This split is deliberate: the AI's contribution is reading text a rule cannot parse;
everything that needs to be trusted as a number is plain, inspectable code.

## Data used in this MVP

`risk_feed` is built entirely from synthetic, illustrative data modelled on the real
structure of the organisation's own ticket schema — fictional ticket IDs, departments,
loss amounts and narratives. No real employer data, anonymized or otherwise, is used
anywhere in this project or its demo: anonymizing a real record does not make it
synthetic, so every row was built from invented examples instead.

For demonstrating root-cause clustering and the RCSA blind-spot rule, two additional
synthetic inputs are used and are **visibly labelled on the dashboard itself**, not
just in this document:

- 33 fully fictional loss-event narratives (`SYNTHETIC_NARRATIVES` in `build_dashboard.js`)
  — no real company, partner, vendor, customer, date or incident appears in them
- An illustrative RCSA rating per process (`RCSA_ILLUSTRATIVE`) — no real RCSA tool is
  integrated yet, so these ratings are placeholders used only to demonstrate the rule

No real confidential employer data (real partner names, internal ticket URLs, real
settlement figures) is used anywhere in this project.

## Known limitations

- Alert thresholds (concentration share, recurrence count, cluster keyword-overlap
  minimum) were tuned against synthetic/illustrative data only, not a full year of
  real operational losses
- KRIs and a real RCSA tool integration are not yet connected — out of scope for this MVP
- Benefit figures in the ROI assessment are directional estimates, not measured outcomes

## Repository contents (this capstone)

- `build_dashboard.js` — the n8n Code node source for the Part B dashboard
- Part A workflow — see the n8n instance (Jira trigger → AI tagging → validation →
  `risk_feed`)
