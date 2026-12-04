# EU AI Act Documentation — AI Operational Risk Intelligence

Dec 4, 2026 · @Murat Çömez

## Risk classification

**Minimal risk** under the EU AI Act. The system does not fall into the Act's prohibited-practice category (Title II) or the high-risk category (Title III, Annex III), and it is not a general-purpose AI model subject to Chapter V.

## Classification reasoning

The high-risk list in Annex III covers specific use cases: biometric identification, access to essential services (e.g. credit scoring, insurance pricing), employment/HR decisions, law enforcement, migration, and justice. This system does none of these -- it reads free-text descriptions of internal operational-risk events (Jira tickets) and tags them against a Basel taxonomy; it does not evaluate, score, or make any decision about a natural person, whether employee or customer. Its output (tags, alerts, a stress-loss estimate) is decision-support material for a human reviewer, not an automated decision with legal or similarly significant effect on anyone.

This reasoning is the author's own reading of the Act's risk tiers, not a legal classification. A production deployment would need this confirmed by legal/compliance before it is relied on.

## Conformity summary

Mandatory conformity assessment, CE marking and notified-body review under the Act apply to high-risk systems (Title III) and to the prohibited practices in Title II. Neither applies to a minimal-risk system, so no mandatory conformity assessment has been performed, and none is required at this classification.

As a voluntary good-practice step (the Act encourages voluntary codes of conduct for non-high-risk systems under Article 95), this project documents its purpose, data sources, and human-in-the-loop design across this document and the companion ROI & Risk Assessment and GDPR documents, rather than relying on the classification alone to justify having no documentation at all.

No Annex IV self-assessment checklist has been completed, because Annex IV is a high-risk-only requirement and does not apply here.

## Technical documentation outline

Annex IV technical documentation is also a high-risk-only requirement, but a short outline is included here as a starting point for a production version.

| Section | What it would cover |
| --- | --- |
| System description & intended purpose | What it does, who uses it, what it does not decide |
| Data sources & provenance | Real vs synthetic/illustrative inputs, kept explicitly separate |
| Method description | The AI tagging step (what it reads, what it outputs) and the deterministic rule engine, documented separately since only one of them is AI |
| Performance & limitations | What is measured vs illustrative; current gaps |
| Human oversight | The validation step before a tag reaches risk\_feed; review required before acting on an alert |
| Risk management | Cross-reference to the risk table in the ROI & Risk Assessment document |
| Record-keeping | What is logged and for how long (see GDPR documentation) |

This MVP does not yet have a completed technical file in this form -- this outline is the skeleton for one, to be filled in once a real RCSA tool and KRI data replace the illustrative inputs used here.
