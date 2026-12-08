# Strategic Plan — AI Operational Risk Intelligence

Project 5, Round 2 · pilot KPIs, communication plan, scaling path

## Pilot design

A 60-day pilot with the operational risk team, running the live dashboard alongside
(not instead of) the existing manual review process, so the pilot can be judged
against a real baseline rather than replacing the baseline before it is trusted.

## Pilot KPIs and go / no-go thresholds

| KPI | Measured as | Go threshold | No-go / iterate signal |
| --- | --- | --- | --- |
| Time saved | Analyst-reported minutes saved per week vs. the pre-pilot manual process | >= 1 hour/week saved, matching the ROI assessment's own assumption | < 30 min/week saved -- the ROI case weakens below the assumption it was built on |
| Detection lag | Days between a qualifying ticket's creation and an analyst acting on the alert it triggers | Same-day to next-business-day | > 1 week -- alerts are not being checked often enough to beat the old monthly cadence |
| Alert precision | Share of fired alerts an analyst confirms were worth escalating | >= 70% | < 50% -- thresholds (LIMIT_SHARE, RECUR_COUNT, CLUSTER_MIN_SHARED) need retuning before wider rollout |
| Adoption | Share of alerts reviewed (accepted/dismissed/escalated) within 48 hours | >= 80% | < 50% -- the dashboard is not part of anyone's actual workflow yet |
| Safety | Confidentiality incidents (real data appearing anywhere in the system) | Zero | Any single incident -- pilot pauses immediately pending review |
| At least one real finding | A control gap, concentration or recurring pattern caught by the dashboard that the prior manual process had not yet caught | >= 1 instance during the pilot | Zero -- the mechanism argued for in the ROI case has not yet shown up in practice |

**Go** if time saved, detection lag and safety all clear their thresholds, with at
least one of precision/adoption/real-finding also clearing theirs. **No-go** (iterate,
not abandon) if time saved or safety fail, or if two or more of the remaining three
fail -- in which case the fix is threshold tuning and a second shorter pilot, not a
rebuild.

## Communication plan

| When | Audience | Message | Channel |
| --- | --- | --- | --- |
| Pilot kickoff | Risk committee | What the pilot measures, the go/no-go thresholds above, and that it runs alongside (not replacing) current review | Risk committee briefing (one slide) |
| Pilot kickoff | Operational risk analysts (the actual users) | How to read an alert, what `generated_by: AI` means, when to override a tag -- ties to the AI literacy note in the EU AI Act documentation | 30-minute walkthrough + the dashboard itself |
| Weekly during pilot | Operational risk analysts | Quick check-in: alerts reviewed, any false positives flagged, any threshold feels wrong | Short async update (chat or email) |
| End of pilot | Risk committee | Go/no-go recommendation against the thresholds above, with the actual numbers | Risk committee briefing |
| If go | Audit, compliance, IT | Formal handover: who owns the n8n instance, who owns threshold changes, retention policy in effect | Written handover note referencing this project's GDPR and EU AI Act documentation |

## How the tool is offered and scaled

1. **Pilot (this plan)**: one team, the three Jira ticket types already in scope
   (loss events, audit findings, regulatory changes), alongside existing manual review.
2. **If go**: the manual review step is retired for the ticket types the dashboard
   covers, with the analyst's role shifting from first-read to alert review --
   freeing the time the ROI case is built on.
3. **Scale by data source, not by team**: next additions are a real RCSA tool feed
   (replacing the illustrative `RCSA_ILLUSTRATIVE` ratings used for the blind-spot
   rule) and real KRI data, both flagged as out-of-scope-for-MVP in the README. Each
   new source gets its own short pilot against the same KPI structure before being
   trusted.
4. **Scale by business unit** only after the data-source scaling above, and only with
   a fresh Article 30 record and risk re-classification per unit (see the GDPR and EU
   AI Act documentation) -- a different business unit's data is not assumed to be
   equivalent to this one's.
5. **No change to how tickets are created.** Scaling never asks ticket-raisers to
   change their workflow; it only changes what happens to a ticket after it is filed
   in Jira, which is why the pilot's adoption risk sits with analysts reviewing
   alerts, not with anyone upstream.
