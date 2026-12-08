# RCSA & KRI Integration — Design Extension

**Status: design only.** Nothing in this document is implemented in the live n8n workflow or the `risk_feed` data table. It specifies how the "Full deployment — next" step on the strategic-deployment slide would actually be built. Written for the IHK presentation to make that roadmap step concrete rather than a one-line label.

## Why this is the next piece of value

The Round 2 MVP tags each loss-event ticket on its own merit — department, process, taxonomy code, severity. It does not check that tag against the process's own formal risk self-assessment (RCSA). A risk rated "Green" in the last RCSA despite a loss event having already happened against it is a higher-value signal than any single ticket tag: it means the organisation's own belief about a risk is out of date. Catching that gap is what this extension adds.

## Concept: a Challenge Engine

This reuses an existing design (from an earlier RCSA automation idea, not invented new for this document): a business owner describes a process end to end; for each step, the AI proposes possible risks against the Basel taxonomy already used in this project; the owner answers whether each risk is applicable and, if so, what control exists. That first pass is the baseline RCSA. The addition here is the second pass: loss events and KRI breaches already flowing through this project's live pipeline *challenge* that baseline afterward, rather than only ever informing a one-time assessment.

## Data model additions

Two new n8n Data tables, alongside the existing `risk_feed` (30 columns, already built):

**`rcsa_register`** — one row per (process, risk) pair:

| Column | Purpose |
| --- | --- |
| `process_id` | Same values already used in `risk_feed.process_id` — no new taxonomy |
| `risk_id` | Basel taxonomy code, same as `risk_feed.risk_id` |
| `owner_answer` | `applicable` / `not_applicable` |
| `owner_rationale` | Free text |
| `control_description` | Free text |
| `control_type` | `preventive` / `detective` / `none` |
| `inherent_likelihood`, `inherent_impact` | 1–5 scale, consistent with the ROI & Risk Assessment document |
| `residual_likelihood`, `residual_impact` | 1–5 scale |
| `last_reviewed` | Date |
| `status` | `Green` / `Amber` / `Red` |

**`kri_thresholds`** — one row per KRI:

| Column | Purpose |
| --- | --- |
| `kri_id`, `process_id` | Identify the indicator and the process it monitors |
| `metric_name`, `direction`, `threshold_value` | What is measured and what counts as a breach |
| `current_value`, `breached` | Latest reading and whether it crosses the threshold |

## Challenge rules

1. A risk with no owner-stated applicability, no control, no matching `risk_feed` loss event, and no KRI breach stays `not_applicable` — untouched.
2. A loss event appears in `risk_feed` for a `(process_id, risk_id)` the owner marked `not_applicable` → flagged as an **applicability contradiction**: the risk is proposed `applicable`, and residual risk can no longer sit at zero.
3. A loss event exists despite a control marked in place → the control is flagged **not effective for this failure mode** (not retroactively "always ineffective" — just that it did not catch this event). The AI checks whether the event matches the control's stated type: a control described as preventive that didn't stop the event means either the control is weaker than rated, or a detective control should exist and doesn't.
4. A KRI breach tied to a `process_id` raises a flag at the process level even with no matching individual loss event yet — a leading indicator, which is the forward-looking piece the current six rule-based dashboard alerts don't cover.
5. Every challenge outcome is a **suggestion for a human reviewer**, exactly like today's AI-tagged rows — nothing here auto-changes an official RCSA rating. A risk officer confirms or rejects each one.

## How it connects to what's already built

- `rcsa_register` and `kri_thresholds` reuse the same `process_id` / `risk_id` values `risk_feed` already tags tickets with — the same Basel taxonomy and the same Part A AI tagging pipeline feed the challenge logic directly. No separate taxonomy to maintain.
- Part B's dashboard would gain a fourth panel ("RCSA consistency") alongside the existing three, listing processes whose current Green/Amber/Red rating looks inconsistent with their loss-event or KRI history.
- The AI's role stays exactly where it already is in this MVP: reading free text and proposing a classification for a human to check, never deciding a final rating by itself. Same human-in-the-loop principle, same `generated_by`/`model`/`prompt_version` transparency fields as the rest of the pipeline.

## What is not built yet

The current live n8n workflow (Part A + Part B) has neither `rcsa_register` nor `kri_thresholds`, runs no challenge logic, and the dashboard has no fourth panel. Building this would need: two new n8n Data tables, a new workflow branch (an RCSA consistency check, triggered alongside or after Part A) and a new section in `build_dashboard.js`. Rough incremental estimate, using the same per-feature logic as the ROI & Risk Assessment document: **8–12 additional build hours** on top of the existing 28-hour MVP build, which at the same €50/hour assumption is roughly €400–€600.

## Working local prototype

The rules above are not just a proposal on paper — `challenge_engine.js` implements them and runs locally, the same pattern as `test_harness.js` already used for the dashboard: plain Node, no n8n involved, reading this repository's own `risk_feed.json` sample plus two new synthetic tables (`rcsa_register_sample.json`, `kri_thresholds_sample.json`).

```
node challenge_engine.js risk_feed.json rcsa_register_sample.json kri_thresholds_sample.json rcsa_challenge_output.html
```

Run against the real 133-row `risk_feed` sample already used throughout this MVP, with four synthetic RCSA answers, it produced:

| Process / risk | RCSA says | Evidence found | Flag raised |
| --- | --- | --- | --- |
| Payment Processing & Payouts / Accounting, Reconciliation & Settlement Errors | Applicable, preventive control in place | 23 loss events, €208,783 total | **Control not effective** |
| Identity & Access Management / Misuse of Privileges | Not applicable | 19 loss events, €2,189 total | **Applicability contradiction** |
| Vendor & Outsourcing Management | Applicable, preventive control | 0 loss events, but a KRI breached (22% vs. a 10% threshold) | **Leading indicator** — flagged before any loss event |
| HR Joiner/Mover/Leaver | Not applicable | No evidence either way | No flag — correctly left alone |

The loss-event counts and euro totals are real numbers from this repo's sample data; the RCSA answers and KRI values are synthetic, since no real RCSA register or KRI feed exists yet. A screenshot of the rendered output is at `docs/screenshots/rcsa_challenge_output.png`. Every flag carries its evidence (event count, euro total, or KRI value) for a human reviewer — nothing here changes an official rating automatically.

**What this prototype is not:** it does not read from or write to the live n8n `risk_feed` data table, and it is not triggered by Jira or wired into Part A or Part B. It proves the challenge logic works against real tagged-ticket data; turning it into a live feature still needs the two n8n Data tables and the dashboard panel described above.
