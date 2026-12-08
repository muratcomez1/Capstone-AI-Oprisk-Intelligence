ROI & Risk Assessment — AI Operational Risk Intelligence

Dec 4, 2026 · @u_IJ5VskyfMxeSwE0o_p7New

Executive summary

This is an illustrative ROI and risk case for the AI operational risk intelligence MVP built for Project 5 (payment-services fintech, Basel operational-risk taxonomy). The system turns Jira loss-event, audit and control data into a live dashboard with six deterministic alert rules, deterministic root-cause clustering, and AI-assisted forward-looking risk tagging from free text. On the cost side, the build is a few days of one person's time plus near-zero marginal run cost on n8n. On the benefit side, the case rests on time saved in manual review and on earlier detection of concentration, recurring and control-gap patterns -- not on audited loss-avoidance figures, since the MVP's risk_feed data is entirely synthetic and illustrative, not yet validated against a full year of real operational losses. The honest conclusion: the MVP demonstrates a payback-positive direction at near-zero cost, and a production rollout would need a pilot period against real loss data to confirm the benefit figures below.

Cost of the status quo

Today, operational risk review of Jira loss events, audit findings and RCSA inputs is manual: an analyst reads each ticket, tags it against the Basel taxonomy, checks it against concentration and recurrence thresholds by eye, and writes up anything concerning. For a payment-services fintech with a steady stream of loss tickets, this is a recurring task, not a one-off -- and the patterns the system is built to catch (a risk type clustering above 20% of 12-month losses, the same risk recurring 3+ times in 90 days, a process rated "Green" in RCSA despite real losses) are exactly the kind that are easy to miss across dozens of tickets reviewed one at a time, especially the cross-ticket patterns that only show up when someone compares free-text root causes across tickets -- the part a human reviewer is least likely to do systematically.

Two costs follow from this: the direct analyst time spent on review and write-up, and the indirect cost of a pattern caught late -- a concentration or control gap that is only noticed after several more loss events than necessary.

What the system does, and where AI adds value

The live dashboard reads the risk_feed n8n data table and presents it in three layers: what happened (loss trend, live feed), what is happening now (six alert rules), and what might happen next (forward-looking risk tagging). Two parts of this are deliberately rule-based, not AI, because they need to be deterministic and auditable: the six alert rules (concentration, recurring, systemic, early-warning score, control gap, RCSA blind spot) and the stress-loss estimate (lambda x multiplier x horizon x P90 historical loss).

AI's job is the part rules alone cannot do: reading unstructured text. That happens upstream, in Part A (already live) -- AI-based scouting and tagging that reads each Jira ticket's free text and assigns Basel risk category, forward-looking driver and severity. Root-cause clustering (new this session) is a separate, deliberately deterministic feature: it groups loss events by keyword overlap in their root-cause narratives -- no LLM call involved -- surfacing a theme like "settlement schema mismatches" across tickets that share no structured field in common, the kind of cross-category pattern a rule on amount or risk-ID alone cannot see. This is the part of the project that answers the lecturer's question of where the LLM is used: the free-text tagging in Part A, and nowhere else in the dashboard's logic -- the clustering, alert rules and stress math are all plain, auditable code.

Cost to build and run

Figures below are assumption-based for this MVP, not an audited budget -- labelled as such throughout.

| Item | Estimate | Basis |
| --- | --- | --- |
| One-time build (this MVP) | ~3-4 person-days | Part A (Jira -> AI tagging -> validation -> data table) + Part B (dashboard, alert rules, clustering) |
| n8n hosting | Existing instance, no incremental cost | Runs on infrastructure already in place for the bootcamp/organization |
| AI/LLM API calls | Low -- one call per new Jira ticket for tagging, no call for the dashboard itself | Dashboard logic (rules, stress math, clustering) runs in a Code node, not an LLM call |
| Ongoing maintenance | About 1 hour a month, assumption | Reviewing alert thresholds (e.g. LIMIT_SHARE, RECUR_COUNT) as real loss volume grows |

The build cost is small because the project reuses an existing Jira workflow and an existing n8n instance rather than standing up new infrastructure; the main cost is the person-time to design the taxonomy, rules and prompts.

Benefit estimate (directional, not audited)

These figures are illustrative placeholders to frame the shape of the case, not measured outcomes -- the MVP has not run long enough against real loss data to measure actual time saved or losses avoided.

- Time saved: if the six alert rules and clustering replace roughly 30-60 minutes of manual cross-ticket review per week, that is a few hours a month of analyst time freed up.
- Faster detection: a concentration or recurring-risk alert that fires automatically on ticket creation, instead of being found at a periodic (e.g. monthly) manual review, shortens the detection lag from weeks to the same day.
- Avoided loss (most speculative): the "RCSA blind spot" rule, for example, flags two processes rated Green in RCSA with losses above a materiality threshold in this illustrative dataset -- catching this kind of gap earlier is the mechanism by which the system could reduce loss, but putting a euro figure on it would require tracking whether an earlier flag actually changed an outcome, which this MVP has not done.

The case for the MVP rests on the first two (time saved, faster detection), which are plausible from the mechanism alone; the third is a hypothesis for a future pilot to test, not a claimed benefit.

ROI summary

The figures below mirror the same illustrative assumptions used on the presentation's ROI slide, kept here as one place to check them against.

|  | 12 months | 36 months |
| --- | --- | --- |
| Build cost | €1,400 | €1,400 |
| Run cost | €600 | €1,800 |
| Value | €2,600 | €7,800 |
| Net benefit | €600 | €4,600 |
| ROI | 30% | 144% |

Breakeven: approximately month 8.4. Assumptions: a 28-hour build at €50/hour; about 1 hour/month of maintenance at €50/hour; about 1 hour/week of analyst time saved at €50/hour -- the same illustrative benchmarks used on the presentation's ROI slide, not measured figures.

|  | Cost | Benefit |
| --- | --- | --- |
| One-time | ~3-4 person-days build | N/A |
| Ongoing (monthly) | A few hours maintenance, near-zero infra/API cost | A few hours of review time freed; same-day instead of monthly detection lag |
| Payback | Reached at approximately month 8.4 of live use, per the ROI summary above, on time saved alone | Faster detection and the RCSA-blind-spot style checks are upside, not required for payback |

Because the marginal cost of running the system is close to zero (existing n8n instance, no LLM call on the dashboard itself), the benefit needed to justify the build is modest: on the time-saved assumption alone it pays back in well under a year (see ROI summary above), and anything it catches earlier than manual review is additional upside. The honest caveat is the same one that runs through this whole document: the benefit side is a plausible mechanism, not yet a measured result.

Risk assessment of the solution itself

| Risk | Likelihood (1-5) | Impact (1-5) | Description | Mitigation |
| --- | --- | --- | --- | --- |
| Model risk (hallucination) | 3 | 2 | AI tagging misreads a ticket's risk category, severity or forward-looking driver | Validation step before a tag reaches risk_feed (Part A); alert rules and stress math stay deterministic, not AI-generated, so a bad tag affects one row, not the whole dashboard's logic |
| False negative | 3 | 3 | A real emerging risk in free text is missed by tagging or clustering | Clustering threshold was tuned offline against this project's own synthetic/illustrative data to avoid both over- and under-merging; thresholds (LIMIT_SHARE, RECUR_COUNT, CLUSTER_MIN_SHARED) are visible constants, not hidden, so they can be reviewed and adjusted |
| Data risk | 2 | 3 | Synthetic/illustrative rows could be mistaken for real evidence | Every synthetic or illustrative input is labelled in the UI itself (sources strip, purple "illustrative" badges) -- not only in documentation |
| Confidentiality risk | 1 | 4 | Real company data (partner names, ticket URLs, settlement figures) must never appear in a bootcamp deliverable shown outside the organization | No real employer data was used in building this MVP; all demonstration data is fictional, modelled on the real structure only |
| Over-reliance / automation bias | 3 | 3 | A reviewer trusts an alert without checking the underlying tickets | Each alert links back to its source tickets; the RCSA blind-spot rule explicitly labels its RCSA input as illustrative so it cannot be read as a real control assessment |
| Vendor/platform risk | 2 | 2 | Dependency on n8n and an external LLM API for tagging | Dashboard logic itself (alerts, stress math) runs in a plain Code node with no external call, so the dashboard keeps working even if the LLM tagging step is unavailable |

Scores use a 1 (very low) to 5 (very high) scale for both likelihood and impact. The two cells that matter most: confidentiality impact (4, despite low likelihood -- the controls that keep likelihood low are exactly what must not lapse) and the false-negative / over-reliance pair (3x3, the main argument for keeping a human reviewer in the loop rather than trusting the dashboard outright).

In an operational-risk function specifically, the main risk of adding an AI layer is that its outputs are treated with more confidence than they deserve -- this is why the design keeps every deterministic, auditable calculation (the six rules, the stress estimate) separate from, and clearly labelled apart from, the AI-derived tagging and clustering.

Limitations and what production would need

This MVP's risk_feed table is built entirely from synthetic, illustrative rows modelled on the real data's structure -- no real Jira tickets, anonymized or otherwise. The ROI and benefit figures above are directional estimates for this reason, not a result measured against a full real dataset.

For a production rollout, this would need: a pilot period logging whether alerts were acted on and whether that changed an outcome (to turn the benefit estimate into a measured one); real RCSA tool integration in place of the illustrative RCSA ratings used for the blind-spot rule; and a larger volume of real loss events to validate the alert thresholds (LIMIT_SHARE, RECUR_COUNT, CLUSTER_MIN_SHARED), which so far were tuned against synthetic/illustrative data only.
