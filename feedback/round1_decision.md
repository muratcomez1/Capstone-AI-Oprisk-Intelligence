# Round 1 -> Round 2: what was kept, what changed

Project 5 · AI Operational Risk Intelligence

## Context

Round 1 asked for a chosen use case and a proof of concept; Round 2 asks for a
working MVP. Two things were explicit going into Round 2: the use case had to be
clearly differentiated from this author's own Project 3 (an RCSA Evidence & Challenge
Agent, a different tool), and the lecturer had specifically asked where the LLM is
actually used in the design -- a question this document's decisions are built around
answering directly rather than vaguely.

## Kept from Round 1

- **The use case**: a payment-services fintech's operational risk function, working
  from Jira loss events, audit findings and regulatory-change tickets, tagged against
  a real Basel operational-risk taxonomy (7 Level-1 event types, ~39 Level-3 risk IDs)
  rather than an invented taxonomy.
- **The three-layer framing**: what happened, what is happening now, what might
  happen next -- carried through from the original concept into the live dashboard's
  actual structure.
- **The goal of finding systemic risks, recurring risks and control gaps** (e.g. a
  process rated Green in the RCSA despite real losses under it), plus forward-looking
  risk tagging from regulatory/change tickets -- all six of the MVP's alert rules and
  the forward-looking tagging step trace back to this original goal.

## Changed or added since Round 1

- **A live system, not a POC.** Round 1's proof of concept showed that an LLM could
  reliably read a ticket's free text and tag it. Round 2 turns that into two running
  n8n workflows: ingestion with validation (Part A) and a live, auto-updating
  dashboard (Part B) -- not a one-off script.
- **A hard answer to "where is the LLM used."** The original concept risked blurring
  AI and rule-based logic together. The MVP now draws that line explicitly and keeps
  it visible in three places at once, not just in prose: the README's "where AI is
  used" table, the `generated_by` / `model` / `prompt_version` fields stamped on every
  AI-tagged row in `risk_feed`, and the dashboard's own visual separation of AI-tagged
  content from the six deterministic alert rules and the stress-loss estimate.
- **Root-cause clustering, added this round**, is deliberately *not* AI -- it groups
  loss events by keyword overlap in their root-cause text, with no LLM call, so it
  does not quietly become a second, undocumented place where the system relies on a
  model's judgment.
- **A validation step was added to Part A** so an AI tagging error affects one row,
  not the dashboard's logic -- this did not exist in the Round 1 proof of concept,
  which only needed to show that tagging was possible, not that a wrong tag was
  contained.
- **Compliance documentation (GDPR, EU AI Act, this ROI assessment) did not exist in
  Round 1** and was built for Round 2 specifically because a live system handling
  (even synthetic) operational-risk data needs a stated lawful basis, risk
  classification and data flow map that a proof of concept does not.
- **Data provenance discipline tightened mid-build.** An internal review during this
  round found that earlier drafts of the README, dashboard code and presentation
  deck described specific Jira-sourced test tickets as a positive, named feature
  ("8 real Jira tickets"), which did not match this project's own stated principle of
  using no real employer data in any delivered artifact. That language was found and
  rewritten throughout (code comments, on-dashboard text, deck slides, documentation)
  to describe all `risk_feed` content as synthetic/illustrative, consistently.
- **The ROI figures were corrected for an internal error** (an early draft claimed
  payback "within the first month," which did not match its own stated assumptions)
  and were recalculated from first principles: a 28-hour build, 1 hour/month
  maintenance, 1 hour/week of analyst time saved, all at an illustrative €50/hour,
  giving an 8.4-month breakeven -- the same figures now shown consistently in both
  the presentation deck and `docs/ROI_Risk_Assessment.md`.

## Still open going into grading

- The live n8n-hosted dashboard workflow was not redeployed with every late-stage
  text fix made to this repository's `build_dashboard.js` -- the two can differ on
  screen until the live workflow is updated to match.
- The `Redact personal data` node in Part A currently redacts the ticket description
  but not the ticket summary before either reaches the AI -- a real gap against this
  document's own data-minimization claim, scoped and disclosed rather than hidden
  (see the GDPR documentation's Data flow map).
- KRIs and a real RCSA tool integration remain out of scope for this MVP, as stated
  in the README since Round 1 planning.
