# GDPR Documentation — AI Operational Risk Intelligence

Dec 4, 2026 · @Murat Çömez

## Scope and purpose

This system processes operational risk data for a fictional payment-services fintech: Jira tickets describing loss events, audit findings and control reviews, tagged by AI against a Basel operational-risk taxonomy and shown on a live dashboard. Its purpose is internal risk monitoring, not customer-facing decisioning. The lawful basis most likely to apply to any personal data it touches is legitimate interest -- internal operational risk management and regulatory compliance (e.g. Basel/BaFin operational risk requirements) that a payment-services firm is already obliged to carry out. This is a preliminary assessment for the purposes of this capstone, not a finalized legal determination; a production deployment would require this confirmed by legal/DPO review, including a documented legitimate-interest balancing test.

## Data flow map

1. **Jira** (source system) -- a ticket is created: a loss event, an audit finding, or a regulatory/change ticket.
2. **n8n Jira Trigger** (Part A) -- fires on ticket creation; pulls the ticket's fields.
3. **Prepare Tickets** (n8n Set node) -- extracts `ticket_key`, `work_type`, `summary`, `description`, `loss_amount_eur`, `department`, `created`; drops everything else Jira sends.
4. **Redact personal data** (n8n Code node) -- strips emails, IBANs and phone numbers from the ticket text *before* it leaves this step. This is the data-minimization control referenced throughout this document.
5. **Past or Future** (n8n Switch node) -- routes the redacted ticket to one of two prompts depending on `work_type` (a past loss/audit event, or a forward-looking change/threat).
6. **AI: tag + root cause / AI: emerging risk scout** (n8n OpenAI node, gpt-4o-mini) -- the only step where data leaves n8n, to the LLM provider acting as a processor. Only the redacted text from step 4 is sent; no raw Jira payload.
7. **Check AI output** (n8n Code node) -- validates the AI's answer against the fixed taxonomy and process lists, marks `needs_review` by rule, and stamps `generated_by: AI` / `model` / `prompt_version` on the row.
8. **Save to risk_feed** (n8n Data table node) -- the finished row is written to the `risk_feed` data table. This is the only place the processed data is stored at rest.
9. **Risk Dashboard** (Part B, separate workflow) -- a Webhook request triggers a read of `risk_feed`, a deterministic build step (`build_dashboard.js`, no AI, no external call), and a Respond-to-Webhook step that serves the finished HTML page to whoever requested it.

Data flows one direction, Jira to dashboard; nothing in Part B writes back to Jira or to `risk_feed`. The only external party in the whole flow is the LLM provider in step 6, and only on already-redacted text.

## Data inventory

| Field (in `risk_feed`) | Personal data? | Notes |
| --- | --- | --- |
| ticket\_key, source, id | No | Internal ticket identifiers |
| risk\_id, process\_id, L1 category | No | Taxonomy codes, not personal |
| loss\_amount\_eur, days\_ago | No | Financial/operational, no individual tied to it |
| summary, root\_cause, scenario (free text) | Possibly, indirectly | Could mention an employee or department involved in a process failure; no customer personal data is used in this MVP |
| department | No | Organizational unit, not an individual |

No customer personal data (names, account numbers, transaction details tied to an individual) is used anywhere in this project. The only place personal data could indirectly appear is in free-text fields if a ticket names an employee -- none of the tickets or synthetic narratives used in this MVP do.

## Data minimization and anonymization

For this MVP, no real employer data -- anonymized or otherwise -- is used anywhere in the delivered demo or data set. Every row in risk\_feed and every dashboard-demonstration narrative is fully synthetic: fictional ticket IDs, fictional company/department names, fictional loss amounts, modelled on the real data's structure but containing no real company, partner, vendor, customer, date or incident. Anonymization alone would not have been enough to satisfy this: an anonymized real record is still real data, not synthetic data, so the dataset was built entirely from invented examples instead. This satisfies data minimization for a bootcamp deliverable that may be shown outside the organization: no real business data, in any form, leaves the organization's own systems.

## Automated decision-making (GDPR Article 22)

The system does not make automated decisions about individuals, so Article 22 does not apply in its strict sense. The AI only tags and classifies ticket-level operational risk data (risk category, severity, forward-looking driver); the six dashboard alert rules are deterministic, not AI; and every alert or flag is a prompt for human review, not an automated action taken against a person (e.g. no automated disciplinary action, credit decision, or account restriction follows from a tag or alert). A human reviewer remains in the loop for every consequential step -- validating AI tags before they reach the data table, and deciding what to do about any alert the dashboard raises.

## Retention and access control

For this MVP, `risk_feed` and the dashboard are accessible only within the n8n instance used for the bootcamp project -- there is no public-facing access. In a production setting, access would be restricted to the operational risk team and relevant control functions (audit, compliance) on a need-to-know basis, consistent with how loss-event and audit data is already handled internally. Retention would follow the organization's existing record-retention policy for operational risk and audit data (typically several years, to support regulatory reporting and trend analysis) rather than a new policy created for this tool.

## Data subject rights and third-party processing

Because no real customer or employee personal data is used in this MVP (see Data inventory and Data minimization above), no data subject rights requests -- access, rectification, erasure, restriction or objection -- are expected to arise from the data this project actually processes. For completeness, a production version would still need a documented channel for an individual to request access to or deletion of any reference to them, and the existing "Redact personal data" step in the live workflow would need to run before any ticket text reaches the AI.

The AI tagging step sends ticket text to a third-party large language model provider acting as a data processor. No real personal data is sent to that provider in this MVP. Before any real personal data were ever introduced, this would require a signed Art. 28 GDPR data processing agreement with the provider, confirmation of where the data is processed (most LLM providers process outside the EEA, e.g. in the US), and the matching transfer safeguard -- such as Standard Contractual Clauses or an adequacy decision -- if personal data were in scope.

Retention and deletion for any real production data would follow the organization's existing record-retention policy for operational risk and audit data (see Retention and access control above), including a defined deletion process once that retention period lapses, rather than a new policy created specifically for this tool.

## Risks and safeguards

| Risk | Safeguard |
| --- | --- |
| Re-identification from free text | No real names, customer data or employee-identifying detail is included in any ticket text used by this MVP |
| Data leakage via AI prompts to a third-party LLM | Only ticket-level operational text (already internal to the organization's own Jira) is sent for tagging; no synthetic or demonstration data sent to the LLM contains real confidential information |
| Confidential business data exposure | Real partner names, internal URLs, and real settlement figures from the employer's systems were explicitly excluded from this project and from any AI tool used to build it |
| Over-trust in AI-derived tags | Human validation step before a tag reaches `risk_feed`; deterministic rules (not AI) drive every alert on the dashboard |

No DPIA has been performed for this MVP, and none is required at this stage: a DPIA is triggered by processing likely to result in high risk to individuals, and this MVP processes no real personal data at all (see Data minimization above). This documentation reflects the MVP as built for the bootcamp capstone; a production deployment that introduced real customer or employee personal data would require a full Data Protection Impact Assessment (DPIA) before go-live -- something this MVP is deliberately scoped to avoid triggering.

## Record of processing activities (Article 30)

A sketch of the entry this processing activity would occupy in a GDPR Article 30 record, in the standard field order, filled in for this MVP as built:

| Field | Entry |
| --- | --- |
| Controller | The payment-services fintech (fictional, for this capstone); operational risk function as process owner |
| Purpose of processing | Internal operational risk monitoring: tagging loss events, audit findings and regulatory-change tickets against a Basel taxonomy; surfacing concentration, recurring-risk and control-gap patterns |
| Lawful basis | Legitimate interest -- operational risk management the firm is already obliged to perform (see Scope and purpose above); not yet confirmed by legal/DPO review |
| Categories of data subjects | None in this MVP (synthetic data only); in production, potentially employees named incidentally in free-text ticket fields -- no customers |
| Categories of personal data | None in this MVP; in production, at most an employee name or role mentioned in a ticket's free text, never a structured field of its own |
| Categories of recipients | The operational risk team (dashboard viewers); the LLM provider as processor (redacted text only, step 6 of the data flow map above) |
| Transfers to third countries | None in this MVP. In production, the LLM provider may process outside the EEA -- would require Standard Contractual Clauses or an adequacy decision before any real personal data is in scope (see Data subject rights and third-party processing above) |
| Retention period | Not applicable to this MVP's synthetic data; in production, the organization's existing operational-risk/audit retention policy, not a new one for this tool |
| Technical and organisational security measures | Redaction step before any text reaches the AI; validation step before an AI tag is saved; access scoped to the n8n instance; no public-facing endpoint for the data table itself |

This register entry is a draft for this capstone, scoped to what the MVP actually does. It is not a substitute for the organization's real Article 30 record, which a production rollout would need to update with the finalized lawful-basis determination and any DPO sign-off.
