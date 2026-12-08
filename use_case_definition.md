# Use Case Definition — AI Operational Risk Intelligence

Project 5, Round 2 · AI Operational Risk Intelligence

## Company profile

A fictional payment-services fintech, about 180 employees, operating in the EU under
payment-institution supervision (Basel operational-risk taxonomy, BaFin-style
regulatory reporting obligations). Core activities: merchant onboarding, payment
processing and payouts, chargebacks and disputes, and transaction monitoring (AML).
Operational risk events are logged as Jira tickets across three categories: loss
events, audit findings, and regulatory/change tickets -- the same three categories
this MVP ingests and tags.

This profile is invented for the capstone. No real company, partner or customer name
appears anywhere in this project or its data (see the GDPR documentation's Data
minimization section).

## Problem

The operational risk function reviews loss events, audit findings and regulatory
changes manually: an analyst reads each Jira ticket, tags it against the Basel
taxonomy by hand, and checks it against concentration and recurrence patterns by eye.
This works for a single ticket but misses cross-ticket patterns -- a risk type
quietly concentrating across many small losses, the same root cause recurring every
few weeks, or a process rated "Green" in the RCSA despite a string of losses under
it -- because no one has time to compare free-text root causes across dozens of
tickets by hand.

## Stakeholders

| Stakeholder | Role in this use case | What they need from the system |
| --- | --- | --- |
| Head of Operational Risk | Sponsor; owns the risk appetite and reporting to the risk committee | A dashboard that surfaces concentration, recurring and control-gap signals before they become a committee-level surprise |
| Operational risk analyst | Primary daily user | A live, auto-updating view that replaces manual Jira review; clear separation of what is AI-derived vs deterministic, so they know what to double-check |
| Compliance / DPO | Reviews data protection and AI Act posture | The GDPR and EU AI Act documentation: lawful basis, data flow, human-in-the-loop design, risk classification |
| IT / engineering (n8n maintainer) | Keeps the two workflows (ingestion, dashboard) running | Workflow exports, a documented data schema (`risk_feed`), and visible, tunable thresholds rather than hidden logic |
| Internal audit | Consumes control-gap alerts (e.g. RCSA blind spot) as an input to audit planning | Every alert traceable back to its source tickets, with illustrative inputs clearly labelled as such |
| Risk committee / executives | Periodic consumers of dashboard summaries | A same-day view of emerging patterns instead of a monthly manual write-up |

## Measurable success criteria

These are the pilot-stage targets a production rollout would be measured against (see
`strategic_plan.md` for the go/no-go thresholds built from them). None of these are
measured yet -- this MVP's `risk_feed` is synthetic and has not run against a real
ticket stream long enough to produce them (see `docs/ROI_Risk_Assessment.md`,
Limitations).

1. **Time saved**: at least 1 hour/week of analyst review time freed, measured against
   the ROI assessment's own assumption of ~1 hour/week saved.
2. **Detection lag**: a concentration, recurring-risk or control-gap alert fires the
   same day a qualifying ticket is created, versus the current monthly manual-review
   cadence.
3. **Alert precision**: at least 70% of fired alerts are confirmed as genuinely
   worth escalating by the reviewing analyst (the remainder being false positives the
   thresholds should be tuned against).
4. **Adoption**: alerts are reviewed (accepted, dismissed or escalated) within 48
   hours of firing, not left unread in the dashboard.
5. **Safety**: zero instances of real confidential data (partner names, customer
   data, internal URLs) appearing in the system or its outputs, for the lifetime of
   the pilot.
