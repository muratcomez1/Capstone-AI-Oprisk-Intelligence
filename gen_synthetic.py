import json, random
random.seed(42)

# Three deliberate cross-category root-cause clusters (the "five unrelated incidents, one cause" pattern),
# plus a spread of standalone incidents for volume/realism. Every name, vendor, amount and date below is
# invented -- none of this is real data, real companies, or real incidents.

rows = []
tk = 1
def add(risk_id, process_id, amount, days_ago, summary, root_cause, dept):
    global tk
    rows.append({
        "ticket_key": f"SYN-{tk:04d}", "risk_id": risk_id, "process_id": process_id,
        "loss_amount_eur": amount, "days_ago": days_ago, "summary": summary,
        "root_cause": root_cause, "department": dept,
    })
    tk += 1

# Cluster 1: one vendor schema change, three different Basel categories / processes
add("7.1.3","PROC-08", 18650, 40,
    "Reconciliation break on incoming settlement file",
    "A payment partner changed the field order in its settlement file during a schema update; automated matching misread the currency code field and produced a reconciliation break.",
    "Reconciliation")
add("7.1.1","PROC-02", 9200, 33,
    "Payout batch rejected by downstream processor",
    "The same settlement file schema update shifted the IBAN field two columns to the right, so the payout batch failed validation and was rejected by the downstream processor.",
    "Payments Operations")
add("7.1.2","PROC-11", 5400, 29,
    "Regulatory report understated settlement totals",
    "The monthly regulatory extract mapping was not updated after the settlement file schema change, so totals pulled from the wrong columns and understated reported settlement volume.",
    "Regulatory Reporting")

# Cluster 2: one identity-verification vendor outage, three different categories / processes
add("6.1.1","PROC-05", 3100, 65,
    "Identity verification vendor latency spike",
    "The identity verification vendor's API returned elevated error rates for roughly 40 minutes, degrading onboarding checks and timing out several verification calls.",
    "IT Operations")
add("2.1.1","PROC-12", 27800, 63,
    "Card-testing pattern detected late",
    "The identity verification vendor outage forced a manual fallback process for new-account checks; the backlog delayed detection of a card-testing pattern by several hours.",
    "Fraud Prevention")
add("4.5.1","PROC-04", 6700, 62,
    "AML alert queue breached review SLA",
    "The same identity verification vendor outage pushed new-account KYC checks into manual review, and the AML alert queue breached its standard review SLA as a result.",
    "AML / Compliance")

# Cluster 3: an overdue access review, two categories / processes
add("6.2.4","PROC-06", 4200, 50,
    "Stale admin permissions found on payments group",
    "The quarterly access review for the payments admin group was not completed on schedule, leaving two stale permission grants active for over 90 days.",
    "Identity & Access Management")
add("7.2.2","PROC-09", 1800, 47,
    "Support agent retained elevated access after role change",
    "A support agent kept elevated account-access rights for three months after a role change, because the same overdue quarterly access review had not caught the stale grant.",
    "Customer Support")

# Standalone incidents: realistic variety, no engineered cluster, covering remaining risk/process combinations
standalone = [
    ("1.1.2","PROC-10", 2200, 300, "Expense claim irregularity flagged by audit",
     "An employee submitted a duplicate expense claim across two reporting periods; the duplicate was not caught because expense and travel systems are not cross-checked automatically.", "HR"),
    ("3.1.1","PROC-10", 1500, 280, "Overtime calculation error for shift workers",
     "A payroll configuration change misapplied the overtime multiplier for night-shift staff for one pay cycle before being corrected.", "HR"),
    ("4.1.1","PROC-06", 15300, 260, "Customer data exposed via misconfigured export",
     "A scheduled data export job used an overly broad query filter, including records outside the intended customer segment in a file sent to an internal analytics team.", "Data Protection"),
    ("4.2.1","PROC-09", 950, 240, "Fee disclosure omitted from onboarding email",
     "A template update removed a required fee-disclosure paragraph from the automated onboarding email for one product line for 11 days.", "Customer Support"),
    ("4.2.4","PROC-09", 1100, 230, "Complaint response exceeded regulatory deadline",
     "A support queue misrouting sent complaint tickets for one product line to a general queue, delaying first response past the regulatory deadline in six cases.", "Customer Support"),
    ("4.3.1","PROC-11", 0, 220, "New reporting obligation identified",
     "A regulatory bulletin introduced a new quarterly disclosure requirement for payment institutions; implementation has not yet started.", "Regulatory Reporting"),
    ("4.4.1","PROC-07", 6400, 210, "Vendor contract missing required data-processing clause",
     "A routine contract audit found that a vendor agreement signed last year omits the data-processing addendum required under the firm's outsourcing policy.", "Vendor Management"),
    ("4.4.5","PROC-10", 800, 200, "Segregation-of-duties gap in payment approvals",
     "One team member held both initiation and approval rights on the payment system for five weeks following a staffing gap, breaching segregation-of-duties policy.", "Payments Operations"),
    ("4.5.2","PROC-04", 11200, 190, "Suspicious transaction pattern not escalated in time",
     "A rule-based alert for structuring-like transaction patterns fired correctly, but the case sat in an unassigned queue for four days before being escalated.", "AML / Compliance"),
    ("6.1.2","PROC-05", 42000, 175, "Core processing outage during peak load",
     "A database connection pool exhausted during a traffic spike, causing a 22-minute outage in core payment processing.", "IT Operations"),
    ("6.1.3","PROC-05", 3300, 160, "Scheduled maintenance window overran",
     "A planned infrastructure maintenance window overran by 90 minutes due to an unexpected migration step, delaying a batch of scheduled payouts.", "IT Operations"),
    ("6.2.1","PROC-05", 61500, 150, "Malware detected on a reporting server",
     "An outdated library on an internal reporting server was exploited to install malware; the server was isolated before any customer-facing system was reached.", "IT Security"),
    ("6.2.2","PROC-06", 7700, 140, "Internal document briefly exposed in shared drive",
     "A permissions misconfiguration on a shared drive briefly exposed an internal risk report to a wider group than intended before being corrected.", "IT Security"),
    ("6.2.3","PROC-05", 19800, 130, "Denial-of-service attempt against payment API",
     "A short-lived denial-of-service attempt targeted the public payment API; rate limiting contained the impact to a 6-minute partial slowdown.", "IT Security"),
    ("7.1.1","PROC-01", 2600, 120, "Merchant onboarding data entry error",
     "A manual data-entry step during merchant onboarding transposed two digits in a settlement account number, delaying the merchant's first payout.", "Merchant Onboarding"),
    ("7.1.1","PROC-08", 4100, 115, "Duplicate settlement entry in ledger",
     "A retry after a timeout caused the same settlement entry to be posted twice before the duplicate-detection check caught it a day later.", "Reconciliation"),
    ("7.1.2","PROC-11", 3900, 105, "Late submission of a routine regulatory return",
     "A handover gap between two analysts meant a routine monthly regulatory return was submitted two days after the deadline.", "Regulatory Reporting"),
    ("7.1.3","PROC-08", 8800, 95, "Reconciliation break from a currency rounding difference",
     "A rounding-convention mismatch between two internal systems produced a small but persistent reconciliation break over several weeks before being identified.", "Reconciliation"),
    ("7.1.3","PROC-02", 13400, 88, "Payout miscalculation for a bulk disbursement run",
     "A bulk disbursement run used a stale fee schedule, slightly overpaying a batch of merchants before the error was caught in the next reconciliation cycle.", "Payments Operations"),
    ("7.2.1","PROC-01", 1200, 80, "Missing client disclaimer on one onboarding flow",
     "A regional onboarding flow variant was missing a required client disclaimer for several weeks after a template split was not fully propagated.", "Merchant Onboarding"),
    ("7.2.2","PROC-06", 5600, 70, "Former employee account not deactivated promptly",
     "An offboarding step was missed, leaving a former employee's system account active for 12 days after their last day.", "Identity & Access Management"),
    ("7.3.2","PROC-07", 22100, 55, "Vendor SLA breach on payment-processing uptime",
     "A core payment-processing vendor fell below its contracted uptime SLA for the quarter, triggering a service-credit review.", "Vendor Management"),
    ("2.1.3","PROC-12", 9700, 45, "Refund fraud pattern across linked accounts",
     "A small group of linked accounts exploited the refund process by returning goods and disputing the original charge; the pattern was identified after the fourth occurrence.", "Fraud Prevention"),
    ("3.1.1","PROC-10", 600, 35, "Shift-swap approval bypassed manager sign-off",
     "A scheduling-tool shortcut allowed two employees to swap shifts without the required manager approval step for one week.", "HR"),
    ("4.4.1","PROC-04", 2900, 25, "Transaction-monitoring threshold left at default after migration",
     "A system migration reset one transaction-monitoring threshold to its default value; the gap was open for nine days before a routine check caught it.", "AML / Compliance"),
]
for risk_id, process_id, amount, days_ago, summary, root_cause, dept in standalone:
    add(risk_id, process_id, amount, days_ago, summary, root_cause, dept)

print(f"total synthetic rows: {len(rows)}")
json.dump(rows, open("/home/claude/partb/synthetic_narratives.json","w"), indent=1)
