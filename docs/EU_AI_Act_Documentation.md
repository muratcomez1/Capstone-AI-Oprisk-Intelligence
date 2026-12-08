# EU AI Act Documentation — AI Operational Risk Intelligence

Dec 4, 2026 · @Murat Çömez

## Risk classification

**Minimal risk** under the EU AI Act. The system does not fall into the Act's prohibited-practice category (Title II) or the high-risk category (Title III, Annex III), and it is not a general-purpose AI model subject to Chapter V.

## Step-by-step classification check

The Act's own classification logic, applied in order, rather than jumping straight to a conclusion:

| Step | Question | Answer | Why |
| --- | --- | --- | --- |
| 1 | Is this an "AI system" under Art. 3(1)? | Yes | It infers tags, root causes and risk categories from text input using a machine-learning model (an LLM), producing output that influences a downstream environment (the risk dashboard and alerts). That meets the Art. 3(1) definition, so the Act applies to it at all. |
| 2 | Is it a prohibited practice under Art. 5? | No | Art. 5 bans things like social scoring, manipulative or exploitative AI, real-time biometric ID in public spaces, and similar practices. This system tags internal loss-event tickets against a risk taxonomy; it does none of these. |
| 3 | Is it a product (or safety component of one) covered by the Annex I sectoral legislation (machinery, toys, medical devices, etc.), which would make it high-risk under Art. 6(1)? | No | It is internal back-office software, not a regulated physical product or a safety component of one, so Art. 6(1)/Annex I never comes into play. |
| 4 | Does it fall under an Annex III high-risk use case, making it high-risk under Art. 6(2)? | No | Annex III lists specific use cases: biometric identification, critical infrastructure, education/vocational access, employment/HR decisions, access to essential services (credit, insurance), law enforcement, migration/asylum, and the administration of justice. This system reads free-text operational-risk tickets and tags them against a Basel taxonomy -- it does not evaluate, score, or decide anything about a natural person's access to a job, service, or legal outcome. |
| 5 | Do the transparency obligations in Art. 50 apply? | Partially / voluntarily | See the dedicated Article 50 section below -- most of Art. 50's triggers (direct interaction with a natural person, synthetic media, public-interest text) don't strictly apply to an internal tagging tool, but the project follows the same principle voluntarily. |

Result: an AI system (step 1), not prohibited (step 2), not Annex I (step 3), not Annex III (step 4) &rarr; **minimal risk**, with Art. 4 and Art. 50 still applying regardless of risk tier (see below).

## Classification reasoning

The high-risk list in Annex III covers specific use cases: biometric identification, access to essential services (e.g. credit scoring, insurance pricing), employment/HR decisions, law enforcement, migration, and justice. This system does none of these -- it reads free-text descriptions of internal operational-risk events (Jira tickets) and tags them against a Basel taxonomy; it does not evaluate, score, or make any decision about a natural person, whether employee or customer. Its output (tags, alerts, a stress-loss estimate) is decision-support material for a human reviewer, not an automated decision with legal or similarly significant effect on anyone.

This reasoning is the author's own reading of the Act's risk tiers, not a legal classification. A production deployment would need this confirmed by legal/compliance before it is relied on.

## Conformity summary

Mandatory conformity assessment, CE marking and notified-body review under the Act apply to high-risk systems (Title III) and to the prohibited practices in Title II. Neither applies to a minimal-risk system, so no mandatory conformity assessment has been performed, and none is required at this classification.

As a voluntary good-practice step (the Act encourages voluntary codes of conduct for non-high-risk systems under Article 95), this project documents its purpose, data sources, and human-in-the-loop design across this document and the companion ROI & Risk Assessment and GDPR documents, rather than relying on the classification alone to justify having no documentation at all.

No Annex IV self-assessment checklist has been completed, because Annex IV is a high-risk-only requirement and does not apply here.

## Article 4 — AI literacy

Article 4 applies regardless of risk tier: providers and deployers must take reasonable measures to ensure sufficient AI literacy among staff and other people who operate or are affected by the system, proportionate to their technical knowledge, experience and the context of use.

For this MVP, two groups need literacy:

| Who | What they need to understand | Status |
| --- | --- | --- |
| The risk analyst reviewing the dashboard | A tag's `generated_by: AI` label means it came from an LLM reading free text, not a deterministic rule, and may need correction before it is relied on; the six alert rules and stress estimate are not AI and do not share that failure mode | README's "Where AI is used, and where it deliberately isn't" table; every AI-tagged row carries `generated_by`, `model` and `prompt_version` fields so this is visible at the data level, not just in documentation |
| Whoever maintains the n8n workflow | How the validation step (`Check AI output`) decides `needs_review`, and that lowering its confidence threshold or widening its allowed-value lists changes what reaches a human versus what is auto-accepted | Documented in this project's README and in the Part A workflow's own code comments; no separate training material exists yet |

What a production rollout would still need: a short onboarding note (half a page) for any new analyst joining the operational risk team, covering how to read the AI-origin fields and when to override a tag rather than trust it. This MVP treats that as out of scope but calls it out explicitly rather than leaving AI literacy undocumented.

## Article 50 — transparency obligations

Article 50 covers four situations. Three do not apply to this system, and it is worth stating why rather than skipping the article:

- **Art. 50(1)** (systems intended to interact directly with a natural person must disclose this) does not apply -- this is an internal back-office tool with no customer- or public-facing interaction. The only people who see its output are operational risk staff, who already know it is an internal AI-assisted tool.
- **Art. 50(2)** (marking synthetic audio/image/video/text content as AI-generated) applies narrowly to generated media, not structured risk tags, so it does not strictly apply here. The project nonetheless follows the same transparency principle voluntarily: every AI-tagged row carries `generated_by: AI`, `model` and `prompt_version` fields at the data level, and the dashboard visually distinguishes AI-derived content (tags, root causes, scenarios) from the deterministic alert rules and stress estimate, so the distinction is visible to anyone looking at either the data or the page, not just this document.
- **Art. 50(4)** (disclosure for AI-generated text published to inform the public on matters of public interest) does not apply -- nothing this system produces is published externally.

The one transparency measure actually relevant here is the voluntary one just described: marking AI origin at the source rather than only in documentation, so the distinction survives even if someone reads the data table without reading this file.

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
