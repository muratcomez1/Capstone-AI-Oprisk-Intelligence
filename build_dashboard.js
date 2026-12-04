// Build dashboard (Code node, mode: Run Once for All Items)
// 1. read every row of risk_feed (from the Data table node)
// 2. keep one row per ticket (if Jira sent a ticket twice, keep the newest)
// 3. work out the KPIs and run the alert rules
// 4. return ONE item with the whole HTML page in the field "html"

// ---------- Settings: the numbers the rules use ----------
const LIMIT_SHARE = 0.20;   // risk appetite: one risk may hold at most 20% of loss euros
const RECUR_COUNT = 3;      // 3+ loss events on one risk in 90 days = recurring
const SYSTEMIC_TYPES = 3;   // 3+ Basel event types in one process in 90 days = systemic
const HIGH_SCORE = 12;      // likelihood x impact of 12 or more = red early warning
const NEW_MINUTES = 60;     // tickets younger than this get a NEW badge

// ---------- Names for the IDs (the Basel taxonomy from Part A) ----------
const L1 = {
  '1': 'Internal Fraud', '2': 'External Fraud',
  '3': 'Employment Practices & Workplace Safety',
  '4': 'Clients, Products, Business Practices & Compliance',
  '5': 'Damage to Physical Assets',
  '6': 'Business Disruption, IT Systems & Cyber Security',
  '7': 'Execution, Delivery & Process Management',
};
const RISK = {
  '1.1.1': 'Bribery & Corruption', '1.1.2': 'Asset Misappropriation / Embezzlement',
  '1.1.3': 'Other Internal Fraud', '2.1.1': 'Card Fraud',
  '2.1.2': 'Transaction Related Fraud', '2.1.3': 'Other External Fraud',
  '3.1.1': 'Unfair Treatment of Employees', '3.1.2': 'Health & Workplace Safety',
  '3.1.3': 'Compensation, Benefit & Termination Disputes',
  '4.1.1': 'Data Breaches', '4.1.2': 'GDPR & Data Protection Violations',
  '4.2.1': 'Failure on Transparency', '4.2.2': 'Failure on Adequacy',
  '4.2.3': 'Failure on Fair Treatment', '4.2.4': 'Complaints Not Properly Handled',
  '4.3.1': 'Change in Laws and Regulations', '4.4.1': 'Non-Conformity with Laws / Regulations',
  '4.4.2': 'Invalid / Incomplete Contract Clauses', '4.4.3': 'Independence of Control Functions',
  '4.4.4': 'Mandatory Training Failures', '4.4.5': 'Improper Positioning of Employees',
  '4.5.1': 'AML / AFC Failures in KYC', '4.5.2': 'Customer Misconduct Prevention Failures',
  '4.6.1': 'Model Selection / Use', '5.1.1': 'Damage to Physical Assets',
  '6.1.1': 'API Availability & Continuity', '6.1.2': 'Infrastructure Availability & Continuity',
  '6.1.3': 'Assets Availability & Continuity', '6.2.1': 'Malicious Code',
  '6.2.2': 'Information Leakage or Exposure', '6.2.3': 'Denial of Service Attacks',
  '6.2.4': 'Misuse of Privileges', '7.1.1': 'Data Entry, Maintenance & Loading Errors',
  '7.1.2': 'Failed Mandatory Reporting', '7.1.3': 'Accounting, Reconciliation & Settlement Errors',
  '7.2.1': 'Missing Client Permissions / Disclaimers', '7.2.2': 'Unapproved Access / Incorrect Client Records',
  '7.3.1': 'Outsourcing & Third-Party Vendor Failures', '7.3.2': 'Vendor Disputes & SLA Breaches',
};
const PROC = {
  'PROC-01': 'Merchant Onboarding', 'PROC-02': 'Payment Processing & Payouts',
  'PROC-03': 'Chargebacks & Disputes', 'PROC-04': 'Transaction Monitoring (AML)',
  'PROC-05': 'Core Cloud Infrastructure', 'PROC-06': 'Identity & Access Management',
  'PROC-07': 'Vendor & Outsourcing Management', 'PROC-08': 'Reconciliation & Safeguarding',
  'PROC-09': 'Customer Support', 'PROC-10': 'HR Joiner/Mover/Leaver',
  'PROC-11': 'Regulatory Reporting', 'PROC-12': 'Fraud Prevention',
};
const FORWARD = ['Regulatory Change', 'Change Request', 'Threat Alert'];

// Entirely fictional loss-event narratives: invented tickets, amounts, vendors and root causes.
// No real company, partner, vendor, customer, date or incident appears anywhere below. They exist
// only to demonstrate root-cause clustering (section 3h) -- risk_feed currently has free text on
// only a handful of tickets, too few to show a cross-category pattern on its own.
const SYNTHETIC_NARRATIVES = [
  { ticket_key: 'SYN-0001', risk_id: '7.1.3', process_id: 'PROC-08', loss_amount_eur: 18650, days_ago: 40,
    summary: 'Reconciliation break on incoming settlement file',
    root_cause: 'A payment partner changed the field order in its settlement file during a schema update; automated matching misread the currency code field and produced a reconciliation break.', department: 'Reconciliation' },
  { ticket_key: 'SYN-0002', risk_id: '7.1.1', process_id: 'PROC-02', loss_amount_eur: 9200, days_ago: 33,
    summary: 'Payout batch rejected by downstream processor',
    root_cause: 'The same settlement file schema update shifted the IBAN field two columns to the right, so the payout batch failed validation and was rejected by the downstream processor.', department: 'Payments Operations' },
  { ticket_key: 'SYN-0003', risk_id: '7.1.2', process_id: 'PROC-11', loss_amount_eur: 5400, days_ago: 29,
    summary: 'Regulatory report understated settlement totals',
    root_cause: 'The monthly regulatory extract mapping was not updated after the settlement file schema change, so totals pulled from the wrong columns and understated reported settlement volume.', department: 'Regulatory Reporting' },
  { ticket_key: 'SYN-0004', risk_id: '6.1.1', process_id: 'PROC-05', loss_amount_eur: 3100, days_ago: 65,
    summary: 'Identity verification vendor latency spike',
    root_cause: 'The identity verification vendor\'s API returned elevated error rates for roughly 40 minutes, degrading onboarding checks and timing out several verification calls.', department: 'IT Operations' },
  { ticket_key: 'SYN-0005', risk_id: '2.1.1', process_id: 'PROC-12', loss_amount_eur: 27800, days_ago: 63,
    summary: 'Card-testing pattern detected late',
    root_cause: 'The identity verification vendor outage forced a manual fallback process for new-account checks; the backlog delayed detection of a card-testing pattern by several hours.', department: 'Fraud Prevention' },
  { ticket_key: 'SYN-0006', risk_id: '4.5.1', process_id: 'PROC-04', loss_amount_eur: 6700, days_ago: 62,
    summary: 'AML alert queue breached review SLA',
    root_cause: 'The same identity verification vendor outage pushed new-account KYC checks into manual review, and the AML alert queue breached its standard review SLA as a result.', department: 'AML / Compliance' },
  { ticket_key: 'SYN-0007', risk_id: '6.2.4', process_id: 'PROC-06', loss_amount_eur: 4200, days_ago: 50,
    summary: 'Stale admin permissions found on payments group',
    root_cause: 'The quarterly access review for the payments admin group was not completed on schedule, leaving two stale permission grants active for over 90 days.', department: 'Identity & Access Management' },
  { ticket_key: 'SYN-0008', risk_id: '7.2.2', process_id: 'PROC-09', loss_amount_eur: 1800, days_ago: 47,
    summary: 'Support agent retained elevated access after role change',
    root_cause: 'A support agent kept elevated account-access rights for three months after a role change, because the same overdue quarterly access review had not caught the stale grant.', department: 'Customer Support' },
  { ticket_key: 'SYN-0009', risk_id: '1.1.2', process_id: 'PROC-10', loss_amount_eur: 2200, days_ago: 300,
    summary: 'Expense claim irregularity flagged by audit',
    root_cause: 'An employee submitted a duplicate expense claim across two reporting periods; the duplicate was not caught because expense and travel systems are not cross-checked automatically.', department: 'HR' },
  { ticket_key: 'SYN-0010', risk_id: '3.1.1', process_id: 'PROC-10', loss_amount_eur: 1500, days_ago: 280,
    summary: 'Overtime calculation error for shift workers',
    root_cause: 'A payroll configuration change misapplied the overtime multiplier for night-shift staff for one pay cycle before being corrected.', department: 'HR' },
  { ticket_key: 'SYN-0011', risk_id: '4.1.1', process_id: 'PROC-06', loss_amount_eur: 15300, days_ago: 260,
    summary: 'Customer data exposed via misconfigured export',
    root_cause: 'A scheduled data export job used an overly broad query filter, including records outside the intended customer segment in a file sent to an internal analytics team.', department: 'Data Protection' },
  { ticket_key: 'SYN-0012', risk_id: '4.2.1', process_id: 'PROC-09', loss_amount_eur: 950, days_ago: 240,
    summary: 'Fee disclosure omitted from onboarding email',
    root_cause: 'A template update removed a required fee-disclosure paragraph from the automated onboarding email for one product line for 11 days.', department: 'Customer Support' },
  { ticket_key: 'SYN-0013', risk_id: '4.2.4', process_id: 'PROC-09', loss_amount_eur: 1100, days_ago: 230,
    summary: 'Complaint response exceeded regulatory deadline',
    root_cause: 'A support queue misrouting sent complaint tickets for one product line to a general queue, delaying first response past the regulatory deadline in six cases.', department: 'Customer Support' },
  { ticket_key: 'SYN-0014', risk_id: '4.3.1', process_id: 'PROC-11', loss_amount_eur: 0, days_ago: 220,
    summary: 'New reporting obligation identified',
    root_cause: 'A regulatory bulletin introduced a new quarterly disclosure requirement for payment institutions; implementation has not yet started.', department: 'Regulatory Reporting' },
  { ticket_key: 'SYN-0015', risk_id: '4.4.1', process_id: 'PROC-07', loss_amount_eur: 6400, days_ago: 210,
    summary: 'Vendor contract missing required data-processing clause',
    root_cause: 'A routine contract audit found that a vendor agreement signed last year omits the data-processing addendum required under the firm\'s outsourcing policy.', department: 'Vendor Management' },
  { ticket_key: 'SYN-0016', risk_id: '4.4.5', process_id: 'PROC-10', loss_amount_eur: 800, days_ago: 200,
    summary: 'Segregation-of-duties gap in payment approvals',
    root_cause: 'One team member held both initiation and approval rights on the payment system for five weeks following a staffing gap, breaching segregation-of-duties policy.', department: 'Payments Operations' },
  { ticket_key: 'SYN-0017', risk_id: '4.5.2', process_id: 'PROC-04', loss_amount_eur: 11200, days_ago: 190,
    summary: 'Suspicious transaction pattern not escalated in time',
    root_cause: 'A rule-based alert for structuring-like transaction patterns fired correctly, but the case sat in an unassigned queue for four days before being escalated.', department: 'AML / Compliance' },
  { ticket_key: 'SYN-0018', risk_id: '6.1.2', process_id: 'PROC-05', loss_amount_eur: 42000, days_ago: 175,
    summary: 'Core processing outage during peak load',
    root_cause: 'A database connection pool exhausted during a traffic spike, causing a 22-minute outage in core payment processing.', department: 'IT Operations' },
  { ticket_key: 'SYN-0019', risk_id: '6.1.3', process_id: 'PROC-05', loss_amount_eur: 3300, days_ago: 160,
    summary: 'Scheduled maintenance window overran',
    root_cause: 'A planned infrastructure maintenance window overran by 90 minutes due to an unexpected migration step, delaying a batch of scheduled payouts.', department: 'IT Operations' },
  { ticket_key: 'SYN-0020', risk_id: '6.2.1', process_id: 'PROC-05', loss_amount_eur: 61500, days_ago: 150,
    summary: 'Malware detected on a reporting server',
    root_cause: 'An outdated library on an internal reporting server was exploited to install malware; the server was isolated before any customer-facing system was reached.', department: 'IT Security' },
  { ticket_key: 'SYN-0021', risk_id: '6.2.2', process_id: 'PROC-06', loss_amount_eur: 7700, days_ago: 140,
    summary: 'Internal document briefly exposed in shared drive',
    root_cause: 'A permissions misconfiguration on a shared drive briefly exposed an internal risk report to a wider group than intended before being corrected.', department: 'IT Security' },
  { ticket_key: 'SYN-0022', risk_id: '6.2.3', process_id: 'PROC-05', loss_amount_eur: 19800, days_ago: 130,
    summary: 'Denial-of-service attempt against payment API',
    root_cause: 'A short-lived denial-of-service attempt targeted the public payment API; rate limiting contained the impact to a 6-minute partial slowdown.', department: 'IT Security' },
  { ticket_key: 'SYN-0023', risk_id: '7.1.1', process_id: 'PROC-01', loss_amount_eur: 2600, days_ago: 120,
    summary: 'Merchant onboarding data entry error',
    root_cause: 'A manual data-entry step during merchant onboarding transposed two digits in a settlement account number, delaying the merchant\'s first payout.', department: 'Merchant Onboarding' },
  { ticket_key: 'SYN-0024', risk_id: '7.1.1', process_id: 'PROC-08', loss_amount_eur: 4100, days_ago: 115,
    summary: 'Duplicate settlement entry in ledger',
    root_cause: 'A retry after a timeout caused the same settlement entry to be posted twice before the duplicate-detection check caught it a day later.', department: 'Reconciliation' },
  { ticket_key: 'SYN-0025', risk_id: '7.1.2', process_id: 'PROC-11', loss_amount_eur: 3900, days_ago: 105,
    summary: 'Late submission of a routine regulatory return',
    root_cause: 'A handover gap between two analysts meant a routine monthly regulatory return was submitted two days after the deadline.', department: 'Regulatory Reporting' },
  { ticket_key: 'SYN-0026', risk_id: '7.1.3', process_id: 'PROC-08', loss_amount_eur: 8800, days_ago: 95,
    summary: 'Reconciliation break from a currency rounding difference',
    root_cause: 'A rounding-convention mismatch between two internal systems produced a small but persistent reconciliation break over several weeks before being identified.', department: 'Reconciliation' },
  { ticket_key: 'SYN-0027', risk_id: '7.1.3', process_id: 'PROC-02', loss_amount_eur: 13400, days_ago: 88,
    summary: 'Payout miscalculation for a bulk disbursement run',
    root_cause: 'A bulk disbursement run used a stale fee schedule, slightly overpaying a batch of merchants before the error was caught in the next reconciliation cycle.', department: 'Payments Operations' },
  { ticket_key: 'SYN-0028', risk_id: '7.2.1', process_id: 'PROC-01', loss_amount_eur: 1200, days_ago: 80,
    summary: 'Missing client disclaimer on one onboarding flow',
    root_cause: 'A regional onboarding flow variant was missing a required client disclaimer for several weeks after a template split was not fully propagated.', department: 'Merchant Onboarding' },
  { ticket_key: 'SYN-0029', risk_id: '7.2.2', process_id: 'PROC-06', loss_amount_eur: 5600, days_ago: 70,
    summary: 'Former employee account not deactivated promptly',
    root_cause: 'An offboarding step was missed, leaving a former employee\'s system account active for 12 days after their last day.', department: 'Identity & Access Management' },
  { ticket_key: 'SYN-0030', risk_id: '7.3.2', process_id: 'PROC-07', loss_amount_eur: 22100, days_ago: 55,
    summary: 'Vendor SLA breach on payment-processing uptime',
    root_cause: 'A core payment-processing vendor fell below its contracted uptime SLA for the quarter, triggering a service-credit review.', department: 'Vendor Management' },
  { ticket_key: 'SYN-0031', risk_id: '2.1.3', process_id: 'PROC-12', loss_amount_eur: 9700, days_ago: 45,
    summary: 'Refund fraud pattern across linked accounts',
    root_cause: 'A small group of linked accounts exploited the refund process by returning goods and disputing the original charge; the pattern was identified after the fourth occurrence.', department: 'Fraud Prevention' },
  { ticket_key: 'SYN-0032', risk_id: '3.1.1', process_id: 'PROC-10', loss_amount_eur: 600, days_ago: 35,
    summary: 'Shift-swap approval bypassed manager sign-off',
    root_cause: 'A scheduling-tool shortcut allowed two employees to swap shifts without the required manager approval step for one week.', department: 'HR' },
  { ticket_key: 'SYN-0033', risk_id: '4.4.1', process_id: 'PROC-04', loss_amount_eur: 2900, days_ago: 25,
    summary: 'Transaction-monitoring threshold left at default after migration',
    root_cause: 'A system migration reset one transaction-monitoring threshold to its default value; the gap was open for nine days before a routine check caught it.', department: 'AML / Compliance' },
];

// ---------- Small helpers ----------
// esc: makes ticket text safe to put in HTML (a ticket could contain <script>)
const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => '&euro;' + Math.round(n).toLocaleString('en-GB');
const pct = x => Math.round(x * 100) + '%';
const riskName = id => RISK[id] ? `${id} ${RISK[id]}` : (id || '&ndash;');
const procName = id => PROC[id] ? `${id} ${PROC[id]}` : (id || '&ndash;');
const when = d => new Date(d).toLocaleString('en-GB', {
  timeZone: 'Europe/Berlin', day: '2-digit', month: 'short',
  hour: '2-digit', minute: '2-digit',
});
const now = new Date();
const DAY = 24 * 60 * 60 * 1000;
const ageDays = r => (now - new Date(r.created)) / DAY;
const isLoss = r => /^Loss Event/.test(r.work_type);

// ---------- 1 + 2. Read the rows, one row per ticket ----------
const all = $input.all().map(i => i.json).filter(r => r.ticket_key);
const byKey = {};
for (const r of all) {
  if (!byKey[r.ticket_key] || r.id > byKey[r.ticket_key].id) byKey[r.ticket_key] = r;
}
const rows = Object.values(byKey);
const duplicates = all.length - rows.length;

// ---------- 3a. The groups of rows the page needs ----------
const losses12 = rows.filter(r => isLoss(r) && ageDays(r) <= 365);
const losses90 = losses12.filter(r => ageDays(r) <= 90);
const forward = rows.filter(r => FORWARD.includes(r.work_type));
const audits = rows.filter(r => r.work_type === 'Audit Finding');
const review = rows.filter(r => r.needs_review === true);
const live = rows.filter(r => r.source === 'jira')
  .sort((a, b) => new Date(b.created) - new Date(a.created));

// ---------- 3b. KPIs: where do we lose money? ----------
const totalLoss = losses12.reduce((s, r) => s + (Number(r.loss_amount_eur) || 0), 0);
const byRisk = {};   // risk_id -> { eur, n }
const byL1 = {};     // '7' -> { eur, n }
for (const r of losses12) {
  const id = r.risk_id || 'untagged';
  const l1 = id.split('.')[0];
  const amount = Number(r.loss_amount_eur) || 0;
  byRisk[id] = byRisk[id] || { eur: 0, n: 0 };
  byRisk[id].eur += amount; byRisk[id].n += 1;
  byL1[l1] = byL1[l1] || { eur: 0, n: 0 };
  byL1[l1].eur += amount; byL1[l1].n += 1;
}
const share = eurAmount => totalLoss > 0 ? eurAmount / totalLoss : 0;
const topRisks = Object.entries(byRisk).sort((a, b) => b[1].eur - a[1].eur);
const [topId, top] = topRisks[0] ?? ['', { eur: 0, n: 0 }];

// ---------- 3c. The alert rules (fixed rules, not AI) ----------
const alerts = [];
const keys = list => list.slice(-4).map(r => esc(r.ticket_key)).join(', ');

// Rule 1 Concentration: one risk holds more than 20% of loss euros
for (const [id, v] of topRisks) {
  if (share(v.eur) > LIMIT_SHARE) {
    alerts.push({ level: 'red', rule: 'Concentration', eur: v.eur,
      title: `${riskName(id)} holds ${pct(share(v.eur))} of loss euros (limit ${pct(LIMIT_SHARE)})`,
      detail: `${eur(v.eur)} from ${v.n} loss events in 12 months.` });
  }
}

// Rule 2 Recurring: the same risk keeps happening (3+ events in 90 days)
const recent = {};
for (const r of losses90) (recent[r.risk_id] = recent[r.risk_id] || []).push(r);
for (const [id, list] of Object.entries(recent)) {
  if (id && list.length >= RECUR_COUNT) {
    const sum = list.reduce((s, r) => s + (Number(r.loss_amount_eur) || 0), 0);
    alerts.push({ level: 'amber', rule: 'Recurring', eur: sum,
      title: `${riskName(id)}: ${list.length} loss events in 90 days`,
      detail: `${eur(sum)} lost. Latest: ${keys(list)}. The control is not stopping repeats.` });
  }
}

// Rule 3 Systemic: one process fails in 3+ different Basel event types
const perProc = {};
for (const r of losses90) {
  if (!r.process_id || !r.risk_id) continue;
  perProc[r.process_id] = perProc[r.process_id] || new Set();
  perProc[r.process_id].add(r.risk_id.split('.')[0]);
}
for (const [p, types] of Object.entries(perProc)) {
  if (types.size >= SYSTEMIC_TYPES) {
    const names = [...types].sort().map(t => `${t} ${L1[t] ?? ''}`).join('; ');
    alerts.push({ level: 'amber', rule: 'Systemic', eur: 0,
      title: `${procName(p)}: losses from ${types.size} Basel event types in 90 days`,
      detail: `${esc(names)}. A weakness across the whole process, not one control.` });
  }
}

// Rule 4 Early warning: a forward-looking ticket raises a risk that already lost money
for (const f of forward) {
  const raised = String(f.risk_ids || '').split(',').map(s => s.trim()).filter(Boolean);
  const hit = raised.filter(id => byRisk[id]);
  if (hit.length === 0) continue;
  const score = (Number(f.likelihood) || 0) * (Number(f.impact) || 0);
  const past = hit.reduce((s, id) => s + byRisk[id].eur, 0);
  alerts.push({ level: score >= HIGH_SCORE ? 'red' : 'amber', rule: 'Early warning', eur: past,
    title: `${esc(f.ticket_key)} (${esc(f.work_type)}) raises ${hit.map(riskName).join(' and ')}`,
    detail: `These risks already lost ${eur(past)} in 12 months. AI score: likelihood ${f.likelihood} &times; impact ${f.impact} = ${score}.` });
}

// Rule 5 Control gap: an audit finding on a risk that also had loss events
for (const a of audits) {
  if (a.risk_id && byRisk[a.risk_id]) {
    alerts.push({ level: 'red', rule: 'Control gap', eur: byRisk[a.risk_id].eur,
      title: `Audit finding ${esc(a.ticket_key)} and losses on ${riskName(a.risk_id)}`,
      detail: `${byRisk[a.risk_id].n} loss events (${eur(byRisk[a.risk_id].eur)}) in 12 months: the control is not working.` });
  }
}

// Rule 6 RCSA blind spot: a process self-assessed as effective, but losses say otherwise.
// IMPORTANT: no RCSA tool is integrated in this MVP. RCSA_ILLUSTRATIVE below is a labeled,
// illustrative placeholder standing in for "the most recent RCSA rating per process" -- it is
// NOT a real self-assessment. The loss euro figure it is checked against comes from risk_feed.
// This exists to demonstrate the pattern from the reference blueprint ("Control effectiveness
// intelligence": RCSA says Effective, evidence says otherwise) using the project's own data.
const RCSA_ILLUSTRATIVE = {
  'PROC-01': 'Green', 'PROC-02': 'Green', 'PROC-03': 'Amber', 'PROC-04': 'Amber',
  'PROC-05': 'Red',   'PROC-06': 'Amber', 'PROC-07': 'Amber', 'PROC-08': 'Amber',
  'PROC-09': 'Amber', 'PROC-10': 'Green', 'PROC-11': 'Amber', 'PROC-12': 'Red',
};
const RCSA_MATERIALITY = 1000; // below this, a mismatch isn't worth flagging
const byProc = {}; // process_id -> { eur, n } -- losses, last 12 months
for (const r of losses12) {
  if (!r.process_id) continue;
  const amount = Number(r.loss_amount_eur) || 0;
  byProc[r.process_id] = byProc[r.process_id] || { eur: 0, n: 0 };
  byProc[r.process_id].eur += amount; byProc[r.process_id].n += 1;
}
for (const [p, v] of Object.entries(byProc)) {
  if (RCSA_ILLUSTRATIVE[p] === 'Green' && v.eur > RCSA_MATERIALITY) {
    alerts.push({ level: 'amber', rule: 'RCSA blind spot', eur: v.eur, illustrative: true,
      title: `${procName(p)}: rated Green in RCSA, but ${eur(v.eur)} in losses in 12 months`,
      detail: `${v.n} loss events against a process self-assessed as effective. The RCSA rating is an illustrative placeholder (no RCSA tool integrated).` });
  }
}

// Red first, then the biggest money first
alerts.sort((a, b) => (a.level === b.level ? b.eur - a.eur : a.level === 'red' ? -1 : 1));

// ---------- 3d. Stress sizing for forward-looking tickets ----------
// Pure arithmetic on loss history already in risk_feed. No new AI call, no invented euros.
// expected loss = lambda x m x H x mean severity ; worst case = lambda x m x H x p90
// lambda = events per month (last 12 months), m = the AI's stress_factor for this ticket,
// H = stress horizon in months, p90 = the loss that only 1 in 10 events of that risk exceeds.
const STRESS_HORIZON_MONTHS = 6; // matches "for the next 6 months" in the scout's own prompt
const STRESS_MIN_EVENTS = 5;     // below this, mark the estimate as thin data
const lossAmountsByRisk = {};
for (const r of losses12) {
  if (!r.risk_id) continue;
  (lossAmountsByRisk[r.risk_id] = lossAmountsByRisk[r.risk_id] || []).push(Number(r.loss_amount_eur) || 0);
}
function p90(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.9 * s.length) - 1)];
}
function stressEstimate(riskIds, m) {
  let expected = 0, worst = 0, known = 0, thin = false;
  const unknown = [];
  for (const id of riskIds) {
    const amounts = lossAmountsByRisk[id];
    if (!amounts || amounts.length === 0) { unknown.push(id); continue; }
    const lambda = amounts.length / 12;
    const mean = amounts.reduce((s, x) => s + x, 0) / amounts.length;
    expected += lambda * m * STRESS_HORIZON_MONTHS * mean;
    worst += lambda * m * STRESS_HORIZON_MONTHS * p90(amounts);
    if (amounts.length < STRESS_MIN_EVENTS) thin = true;
    known++;
  }
  return { expected, worst, known, unknown, thin };
}

// ---------- 3e. Loss trend, last 12 calendar months ----------
// Pure arithmetic bucketing of loss_amount_eur by month, for the trend chart only.
const monthBuckets = [];
for (let i = 11; i >= 0; i--) {
  const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
  monthBuckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`,
    label: d.toLocaleString('en-GB', { month: 'short' }), eur: 0 });
}
const bucketByKey = Object.fromEntries(monthBuckets.map(b => [b.key, b]));
for (const r of losses12) {
  const d = new Date(r.created);
  const key = `${d.getFullYear()}-${d.getMonth()}`;
  if (bucketByKey[key]) bucketByKey[key].eur += Number(r.loss_amount_eur) || 0;
}

// ---------- 3h. Root-cause clustering (demonstration) ----------
// Groups incidents that share language across DIFFERENT Basel categories or processes --
// the pattern a risk_id filter can never show, because it only reads the category, not the text.
// Combines the tickets that carry AI-read free text with SYNTHETIC_NARRATIVES (fully fictional)
// so the mechanism has enough volume to demonstrate on. Each cluster shows which members came
// from a live ticket vs a synthetic narrative; the two are never blended into one number.
const CLUSTER_STOPWORDS = new Set(`the a an to of in on for and or is was were by with that this which
due caused because after from its it at as not be been before over one two three so did has have had
into out than then when while during per such used use gap issue also same process system account
payment change review control service customer team report error manual step time day days week
weeks month months amount batch file update required routine internal external schedule scheduled
policy request approval identified caught delayed delaying resulted result impact following within
found active remained missing incorrect correct several single multiple additional standard regular
quarterly monthly annual pattern queue flagged detected triggered rights right grants grant left reset
default open role vendor vendors payments group groups member staff outage reporting reported reports
went being there their having does production live down make made full part way still yet upon`
  .split(/\s+/).filter(Boolean));
const CLUSTER_MIN_SHARED = 3; // tuned offline: 2 over-merges unrelated tickets, 4 finds nothing
function keywordSet(text) {
  return new Set(String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(w => w.length > 3 && !CLUSTER_STOPWORDS.has(w)));
}
const textRows = [];
for (const r of rows) {
  const isFwd = FORWARD.includes(r.work_type);
  const text = isFwd ? r.scenario : r.root_cause;
  const riskId = isFwd ? String(r.risk_ids || '').split(',')[0].trim() : r.risk_id;
  if (text && riskId) textRows.push({ ticket_key: r.ticket_key, risk_id: riskId, process_id: r.process_id,
    root_cause: text, loss_amount_eur: Number(r.loss_amount_eur) || 0, real: true });
}
for (const n of SYNTHETIC_NARRATIVES) {
  textRows.push({ ticket_key: n.ticket_key, risk_id: n.risk_id, process_id: n.process_id,
    root_cause: n.root_cause, loss_amount_eur: n.loss_amount_eur, real: false });
}
for (const t of textRows) t.kw = keywordSet(t.root_cause);
const clusterParent = textRows.map((_, i) => i);
function clusterFind(i) { while (clusterParent[i] !== i) { clusterParent[i] = clusterParent[clusterParent[i]]; i = clusterParent[i]; } return i; }
function clusterUnion(i, j) { const a = clusterFind(i), b = clusterFind(j); if (a !== b) clusterParent[a] = b; }
for (let i = 0; i < textRows.length; i++) {
  for (let j = i + 1; j < textRows.length; j++) {
    const a = textRows[i], b = textRows[j];
    const l1a = (a.risk_id || '').split('.')[0], l1b = (b.risk_id || '').split('.')[0];
    if (l1a === l1b && a.process_id === b.process_id) continue; // must cross a category or process
    let shared = 0;
    for (const w of a.kw) if (b.kw.has(w)) shared++;
    if (shared >= CLUSTER_MIN_SHARED) clusterUnion(i, j);
  }
}
const clusterGroups = {};
textRows.forEach((t, i) => { const root = clusterFind(i); (clusterGroups[root] = clusterGroups[root] || []).push(t); });
const clusters = Object.values(clusterGroups).filter(c => c.length >= 2)
  .sort((a, b) => b.length - a.length);
function clusterLabel(c) {
  const counts = {};
  for (const t of c) for (const w of t.kw) counts[w] = (counts[w] || 0) + 1;
  const top = Object.entries(counts).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
  return top.slice(0, 3).map(([w]) => w).join(', ') || 'shared language';
}

// ---------- 3f. Chart builders (inline SVG: no external JS, so it always renders
// inside n8n's sandboxed webhook iframe, online or offline) ----------
const PALETTE = ['#5b8def', '#f2994a', '#eb5757', '#27ae60', '#9b51e0', '#56ccf2', '#f2c94c'];

function trendChartSVG(buckets) {
  const w = 760, h = 150, padL = 50, padB = 20, padT = 10;
  const max = Math.max(1, ...buckets.map(b => b.eur));
  const bw = (w - padL - 10) / buckets.length;
  const grid = [0.25, 0.5, 0.75, 1].map(f => {
    const y = padT + (h - padB - padT) * (1 - f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 6}" y2="${y.toFixed(1)}" stroke="#242c42" stroke-width="1"/>
      <text x="2" y="${(y + 3).toFixed(1)}" font-size="9" fill="#6b7694">${eur(max * f)}</text>`;
  }).join('');
  const bars = buckets.map((b, i) => {
    const bh = (h - padB - padT) * (b.eur / max);
    const barW = bw * 0.62;
    const x = padL + i * bw + (bw - barW) / 2;
    const y = h - padB - Math.max(bh, b.eur > 0 ? 2 : 0);
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(bh, b.eur > 0 ? 2 : 0).toFixed(1)}" rx="3" fill="url(#barGrad)"><title>${esc(b.label)}: ${eur(b.eur)}</title></rect>
      <text x="${(x + barW / 2).toFixed(1)}" y="${h - 4}" font-size="9" fill="#8891a8" text-anchor="middle">${esc(b.label)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart">
    <defs><linearGradient id="barGrad" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#3d6bff"/><stop offset="100%" stop-color="#7aa2ff"/>
    </linearGradient></defs>
    ${grid}${bars}
  </svg>`;
}

function donutSVG(entries) {
  const total = entries.reduce((s, [, v]) => s + v.eur, 0) || 1;
  const cx = 90, cy = 90, r = 72, rInner = 44;
  const toXY = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
  const toXYi = (a) => [cx + rInner * Math.cos(a * Math.PI / 180), cy + rInner * Math.sin(a * Math.PI / 180)];
  let angle = -90;
  const arcs = entries.map(([id, v], i) => {
    const frac = v.eur / total;
    const a0 = angle, a1 = angle + Math.max(frac * 360, total > 0 && v.eur > 0 ? 1.5 : 0);
    angle = a0 + frac * 360;
    const large = (a1 - a0) > 180 ? 1 : 0;
    const [x0, y0] = toXY(a0), [x1, y1] = toXY(a1);
    const [ix1, iy1] = toXYi(a1), [ix0, iy0] = toXYi(a0);
    const color = PALETTE[i % PALETTE.length];
    const path = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L ${ix1.toFixed(2)} ${iy1.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${ix0.toFixed(2)} ${iy0.toFixed(2)} Z`;
    return `<path d="${path}" fill="${color}"><title>${esc(L1[id] ?? 'Untagged')}: ${eur(v.eur)} (${pct(v.eur / total)})</title></path>`;
  }).join('');
  return `<svg viewBox="0 0 180 180" class="donut">${arcs}
    <text x="90" y="85" text-anchor="middle" font-size="16" fill="#eef0f6" font-weight="700">${eur(total)}</text>
    <text x="90" y="102" text-anchor="middle" font-size="9" fill="#8891a8">12mo loss</text></svg>`;
}

function hBarsSVG(entries, maxN) {
  const list = entries.slice(0, maxN);
  const max = Math.max(1, ...list.map(([, v]) => v.eur));
  const rowH = 28, w = 480, labelW = 215;
  const h = rowH * list.length + 4;
  const rows = list.map(([id, v], i) => {
    const y = i * rowH + 2;
    const bw = Math.max((w - labelW - 70) * (v.eur / max), 2);
    const over = share(v.eur) > LIMIT_SHARE;
    const label = riskName(id).replace(/&[a-z]+;/g, ' ').slice(0, 34);
    return `<text x="0" y="${y + 15}" font-size="11" fill="#c7cde0">${esc(label)}</text>
      <rect x="${labelW}" y="${y + 3}" width="${bw.toFixed(1)}" height="16" rx="3" fill="${over ? '#eb5757' : '#5b8def'}"/>
      <text x="${(labelW + bw + 8).toFixed(1)}" y="${y + 15}" font-size="11" fill="#c7cde0">${eur(v.eur)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart hbars">${rows || ''}</svg>`;
}

const ICONS = {
  coin: `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="12" y="16" font-size="11" text-anchor="middle" fill="currentColor" font-weight="700">&euro;</text></svg>`,
  target: `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3a5 5 0 0 0-5 5v3.3c0 .6-.2 1.2-.6 1.7L5 15.5h14l-1.4-2.5a2.6 2.6 0 0 1-.6-1.7V8a5 5 0 0 0-5-5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.5 18a2.5 2.5 0 0 0 5 0" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 19c.8-3 3.3-5 7-5s6.2 2 7 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
};

// ---------- 4. The HTML page ----------
const webhookUrl = $('Webhook').first().json.webhookUrl || '';
const badge = (text, cls) => `<span class="b ${cls}">${text}</span>`;
const isNew = r => (now - new Date(r.created)) / 60000 <= NEW_MINUTES;

const tiles = `
<div class="tiles">
  <div class="tile"><div class="k">${ICONS.coin} Loss, last 12 months</div><div class="v">${eur(totalLoss)}</div><div class="s">${losses12.length} loss events</div></div>
  <div class="tile ${share(top.eur) > LIMIT_SHARE ? 'red' : ''}"><div class="k">${ICONS.target} Largest risk share</div><div class="v">${pct(share(top.eur))}</div><div class="s">${riskName(topId)} &middot; limit ${pct(LIMIT_SHARE)}</div></div>
  <div class="tile ${alerts.length ? 'amber' : ''}"><div class="k">${ICONS.bell} Alerts from the rules</div><div class="v">${alerts.length}</div><div class="s">${alerts.filter(a => a.level === 'red').length} red &middot; all to be confirmed</div></div>
  <div class="tile ${review.length ? 'amber' : ''}"><div class="k">${ICONS.check} Waiting for human review</div><div class="v">${review.length}</div><div class="s">sent by rule, not by AI confidence</div></div>
</div>`;

// Every alert is built on AI tags, and AI mistakes can push a risk over the limit
// (Round 1 backtest: 7.1.3 went from 23% to 33% because of wrong tags).
// So each alert is marked "To confirm": a person checks it before the risk committee.
const alertList = alerts.length === 0 ? '<p class="muted">No rule fired.</p>' :
  alerts.map(a => `<div class="alert ${a.level}"><div>${badge(a.rule, a.level)} ${a.illustrative ? badge('Illustrative RCSA input', 'purple') : ''} ${badge('To confirm', 'grey')} <b>${a.title}</b></div><div class="muted">${a.detail}</div></div>`).join('');

const liveRows = live.slice(0, 12).map(r => {
  const fwd = FORWARD.includes(r.work_type);
  const tag = fwd
    ? String(r.risk_ids || '').split(',').filter(Boolean).map(riskName).join('<br>') || '&ndash;'
    : riskName(r.risk_id);
  const why = fwd
    ? `${esc(r.driver)}${r.scenario ? ': ' + esc(r.scenario) : ''}`
    : esc(r.root_cause);
  const status = r.needs_review
    ? badge('Review', 'amber') + `<div class="muted small">${esc(r.review_reason)}</div>`
    : badge('OK', 'green');
  return `<tr>
    <td>${when(r.created)}${isNew(r) ? ' ' + badge('NEW', 'blue') : ''}</td>
    <td><b>${esc(r.ticket_key)}</b><div class="muted small">${esc(r.work_type)}</div></td>
    <td>${esc(r.summary)}</td>
    <td>${tag}<div class="muted small">${procName(r.process_id)}</div></td>
    <td>${why}</td>
    <td>${status}</td></tr>`;
}).join('');

const clusterBlocks = clusters.length === 0 ? '<p class="muted">No cross-category clusters found.</p>' :
  clusters.map(c => {
    const realCount = c.filter(t => t.real).length;
    const cats = [...new Set(c.map(t => { const l1 = (t.risk_id || '').split('.')[0]; return `${l1} ${L1[l1] ?? ''}`; }))];
    const total = c.reduce((s, t) => s + t.loss_amount_eur, 0);
    return `<div class="cluster">
      <div><b>Shared theme: &ldquo;${esc(clusterLabel(c))}&rdquo;</b> ${badge(`${c.length} tickets`, 'blue')} ${realCount ? badge(`${realCount} from Jira`, 'green') : ''} ${badge(`${c.length - realCount} illustrative`, 'purple')}</div>
      <div class="muted small">Spans ${cats.length} Basel categories: ${esc(cats.join('; '))} &middot; combined ${eur(total)}</div>
      <ul class="muted small">${c.map(t => `<li><b>${esc(t.ticket_key)}</b>${t.real ? '' : ' (illustrative)'}: ${esc(t.root_cause)}</li>`).join('')}</ul>
    </div>`;
  }).join('');

const l1Entries = Object.entries(byL1).sort((a, b) => b[1].eur - a[1].eur);
const l1Legend = l1Entries.map(([id, v], i) => `<div class="legend-row">
  <span class="dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
  <span>${id} ${esc(L1[id] ?? 'Untagged')}</span>
  <span class="muted">${eur(v.eur)} &middot; ${pct(share(v.eur))}</span></div>`).join('');

const riskRows = topRisks.slice(0, 8).map(([id, v]) => `<tr class="${share(v.eur) > LIMIT_SHARE ? 'over' : ''}">
  <td>${riskName(id)}</td><td class="r">${v.n}</td><td class="r">${eur(v.eur)}</td>
  <td class="r">${pct(share(v.eur))}${share(v.eur) > LIMIT_SHARE ? ' ' + badge('over limit', 'red') : ''}</td></tr>`).join('');

const fwdRows = [...forward].sort((a, b) => (b.likelihood * b.impact) - (a.likelihood * a.impact)).map(r => {
  const riskIds = String(r.risk_ids || '').split(',').map(s => s.trim()).filter(Boolean);
  const m = [1.5, 2, 3].includes(Number(r.stress_factor)) ? Number(r.stress_factor) : 2;
  const stress = riskIds.length ? stressEstimate(riskIds, m) : null;
  const stressCell = !stress ? '&ndash;'
    : stress.known === 0 ? '<span class="muted small">no loss history for this risk yet</span>'
    : `${eur(stress.expected)} expected<br><span class="muted small">worst case (p90): ${eur(stress.worst)}</span>`
      + (stress.thin ? `<div>${badge('thin data', 'grey')}</div>` : '')
      + (stress.unknown.length ? `<div class="muted small">no history: ${stress.unknown.map(riskName).join(', ')}</div>` : '');
  return `<tr>
  <td><b>${esc(r.ticket_key)}</b><div class="muted small">${esc(r.work_type)}</div></td>
  <td>${esc(r.driver)}</td>
  <td>${riskIds.map(riskName).join('<br>') || '&ndash;'}</td>
  <td class="r">${r.likelihood} &times; ${r.impact} = <b>${(Number(r.likelihood) || 0) * (Number(r.impact) || 0)}</b></td>
  <td>${stressCell}</td>
  <td>${esc(r.scenario)}${r.new_risk_candidate ? '<div>' + badge('New risk?', 'amber') + ' ' + esc(r.new_risk_candidate) + '</div>' : ''}</td></tr>`;
}).join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Operational Risk Intelligence</title>
<style>
 :root{color-scheme:dark}
 *{box-sizing:border-box}
 body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;margin:0;background:#0d1117;color:#e2e6f0}
 header{background:#11162238;background:#131a2b;border-bottom:1px solid #1f2740;color:#fff;padding:18px 28px;display:flex;justify-content:space-between;align-items:center}
 header h1{font-size:19px;margin:0;font-weight:700;letter-spacing:.01em} header .muted{color:#8891a8}
 main{padding:22px 28px;max-width:1300px}
 h2{font-size:14px;margin:30px 0 12px;color:#aeb6cc;text-transform:uppercase;letter-spacing:.05em;font-weight:700}
 .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
 .tile{background:#161d2e;border-radius:12px;padding:16px 18px;border:1px solid #232c45;border-top:3px solid #3a4568}
 .tile.red{border-top-color:#eb5757}.tile.amber{border-top-color:#f2994a}
 .k{font-size:11px;color:#8891a8;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;gap:6px}
 .k svg{color:#5b8def;flex:0 0 auto}
 .tile.red .k svg{color:#eb5757}.tile.amber .k svg{color:#f2994a}
 .v{font-size:26px;font-weight:700;margin:6px 0 2px;color:#f3f5fa}.s{font-size:12px;color:#8891a8}
 .alert{background:#161d2e;border:1px solid #232c45;border-radius:10px;padding:12px 16px;margin-bottom:9px;border-left:4px solid #f2994a}
 .alert.red{border-left-color:#eb5757}
 .alert b{color:#f3f5fa}
 .b{display:inline-block;font-size:10px;font-weight:700;padding:3px 8px;border-radius:10px;color:#0d1117;letter-spacing:.02em}
 .b.red{background:#eb5757;color:#fff}.b.amber{background:#f2994a;color:#1a1200}.b.green{background:#27ae60;color:#fff}.b.blue{background:#5b8def;color:#fff}.b.grey{background:#3a4568;color:#dfe4f2}.b.purple{background:#9b51e0;color:#fff}
 .sources{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 2px;font-size:12px}
 .sources .chip{background:#161d2e;border:1px solid #232c45;border-radius:7px;padding:6px 11px;color:#c7cde0}
 .sources .chip b{color:#f3f5fa}
 .sources .dot2{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px}
 .cluster{background:#161d2e;border:1px solid #232c45;border-radius:10px;padding:12px 16px;margin-bottom:9px;border-left:4px solid #5b8def}
 .cluster ul{margin:6px 0 2px 18px;padding:0}.cluster li{margin:3px 0}
 .muted{color:#8891a8}.small{font-size:11.5px}
 table{width:100%;border-collapse:collapse;background:#161d2e;border-radius:10px;overflow:hidden;font-size:13px;border:1px solid #232c45}
 th{background:#1b2338;text-align:left;padding:9px 10px;font-size:11px;color:#8891a8;text-transform:uppercase;letter-spacing:.04em;font-weight:600}
 td{padding:9px 10px;border-top:1px solid #1f2740;vertical-align:top;color:#dfe4f2}
 td.r,th.r{text-align:right;white-space:nowrap} tr.over td{background:#2a1a1e}
 .two{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}
 .panel{background:#161d2e;border:1px solid #232c45;border-radius:12px;padding:16px 18px}
 .donut-wrap{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
 .legend-row{display:flex;align-items:center;gap:8px;font-size:12.5px;margin:6px 0;color:#dfe4f2}
 .legend-row .muted{margin-left:auto;padding-left:10px;white-space:nowrap}
 .dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto}
 .chart{width:100%;height:auto;display:block}
 .chart.hbars{margin-top:4px}
 a.btn{background:#5b8def;color:#fff;padding:8px 16px;border-radius:7px;text-decoration:none;font-weight:600;font-size:13px}
 footer{padding:18px 28px 32px;font-size:11.5px;color:#6b7694;border-top:1px solid #1f2740;margin-top:10px}
 .layer{margin-top:6px}
 .layer-label{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
   color:#0d1117;background:#5b8def;padding:4px 11px;border-radius:5px;margin:30px 0 8px}
 .tagline{color:#8891a8;font-size:12.5px;margin-top:3px}
 .tagline b{color:#eef0f6}
</style></head><body>
<header>
  <div><h1>Operational Risk Intelligence &middot; live from Jira</h1>
  <div class="muted small">Updated ${when(now)} &middot; ${rows.length} tickets (${live.length} from Jira) &middot; payment services fintech</div>
  <div class="tagline"><b>What happened</b> &rarr; <b>what is happening</b> &rarr; <b>what might happen next</b></div></div>
  ${webhookUrl ? `<a class="btn" href="${esc(webhookUrl)}" target="_top">Refresh</a>` : ''}
</header>
<main>
${tiles}

<div class="sources">
  <span class="chip"><span class="dot2" style="background:#27ae60"></span><b>Live feed (via Jira):</b> ${live.length} tickets with free text read by the AI</span>
  <span class="chip"><span class="dot2" style="background:#5b8def"></span><b>Backtest seed data:</b> ${losses12.length - live.filter(isLoss).length} historical loss amounts, numbers only, no free text &mdash; gives the rules volume to run on</span>
  <span class="chip"><span class="dot2" style="background:#9b51e0"></span><b>Illustrative placeholder:</b> RCSA self-assessment ratings (no RCSA tool integrated) and ${SYNTHETIC_NARRATIVES.length} fictional root-cause narratives (demonstration only)</span>
  <span class="chip"><span class="dot2" style="background:#5b6475"></span><b>Not yet integrated:</b> KRIs, external/peer loss benchmarking (Phase 2)</span>
</div>

<div class="layer">
<div class="layer-label">1 &middot; What happened</div>
<h2>Loss trend, last 12 months</h2>
<div class="panel">${totalLoss > 0 ? trendChartSVG(monthBuckets) : '<p class="muted">No loss events.</p>'}</div>

<h2>Live feed: latest Jira tickets, tagged by AI</h2>
<table><tr><th>Created</th><th>Ticket</th><th>Summary</th><th>AI tag (risk, process)</th><th>AI root cause / scenario</th><th>Check</th></tr>
${liveRows || '<tr><td colspan="6" class="muted">No Jira tickets yet.</td></tr>'}</table>

<div class="two">
 <div class="panel">
  <h2 style="margin-top:0">Where we lose money: Basel event types (12 months)</h2>
  ${totalLoss > 0 ? `<div class="donut-wrap">${donutSVG(l1Entries)}<div style="flex:1;min-width:200px">${l1Legend}</div></div>` : '<p class="muted">No loss events.</p>'}
 </div>
 <div class="panel">
  <h2 style="margin-top:0">Top risks by loss</h2>
  ${topRisks.length ? hBarsSVG(topRisks, 6) : '<p class="muted">No loss events.</p>'}
  <table style="margin-top:12px"><tr><th>Risk</th><th class="r">Events</th><th class="r">Loss</th><th class="r">Share</th></tr>${riskRows}</table>
 </div>
</div>

<h2>Root-cause clusters (demonstration)</h2>
<p class="muted small">Only ${live.filter(r => r.root_cause).length} tickets so far have free text read by the AI &mdash; too few to show a cross-category pattern on their own. The clusters below add ${SYNTHETIC_NARRATIVES.length} fully fictional illustrative narratives (same field structure as the organisation's own ticket schema, invented content) to demonstrate the mechanism: grouping incidents that share language across different Basel categories, which a risk_id filter can never do.</p>
${clusterBlocks}
</div>

<div class="layer">
<div class="layer-label">2 &middot; What is happening now</div>
<h2>Alerts: what the rules found</h2>
<p class="muted small">The rules run on AI tags. A wrong tag can push a risk over the limit, so a person confirms each alert before it goes to the risk committee.</p>
${alertList}
</div>

<div class="layer">
<div class="layer-label">3 &middot; What might happen next</div>
<h2>Emerging risks: forward-looking tickets</h2>
<p class="muted small">The stress estimate is arithmetic on loss history only (frequency &times; this ticket's stress multiplier &times; 6 months &times; typical loss size) &mdash; never an invented euro figure.</p>
<table><tr><th>Ticket</th><th>Driver</th><th>Risks it raises</th><th class="r">L &times; I</th><th>Stress estimate (6mo)</th><th>AI scenario</th></tr>
${fwdRows || '<tr><td colspan="6" class="muted">No forward-looking tickets yet.</td></tr>'}</table>
</div>

</main>
<footer>AI-generated content: risk tags, root causes, scenarios and likelihood/impact scores come from the AI in Part A (gpt-4o-mini) and are checked by a person when a rule sends them to review.
The alerts and stress estimates on this page are fixed rules and arithmetic, not AI. The "RCSA blind spot" alert and the root-cause clusters use illustrative placeholder inputs (an RCSA rating and ${SYNTHETIC_NARRATIVES.length} fictional narratives &mdash; no RCSA tool integrated, no real companies or incidents named); these are labelled wherever they appear. Every input on this page, including the Jira-sourced tickets, is synthetic and illustrative, modelled on the organisation's own ticket structure. Source: n8n Data table risk_feed${duplicates ? ` (${duplicates} duplicate rows hidden)` : ''}.</footer>
</body></html>`;

return [{ json: { html } }];
