// RCSA & KRI Challenge Engine -- local prototype, NOT wired into the live n8n workflow.
// Demonstrates the design in docs/RCSA_KRI_Integration.md by running the challenge
// rules against this repo's own risk_feed sample and two new synthetic tables
// (rcsa_register_sample.json, kri_thresholds_sample.json).
//
// Usage:
//   node challenge_engine.js <risk_feed.json> rcsa_register_sample.json kri_thresholds_sample.json rcsa_challenge_output.html
//
// What this is: a working local script, same pattern as test_harness.js for the
// dashboard -- no n8n required, no live data table touched. What this is NOT: part
// of the live Part A/Part B pipeline. See "What is not built yet" in the design doc.

const fs = require('fs');

const [, , riskFeedPath, rcsaPath, kriPath, outHtmlPath] = process.argv;
if (!riskFeedPath || !rcsaPath || !kriPath) {
  console.error('Usage: node challenge_engine.js <risk_feed.json> <rcsa_register.json> <kri_thresholds.json> [out.html]');
  process.exit(1);
}

const riskFeed = JSON.parse(fs.readFileSync(riskFeedPath, 'utf8'));
const rcsaRows = JSON.parse(fs.readFileSync(rcsaPath, 'utf8'));
const kriRows = JSON.parse(fs.readFileSync(kriPath, 'utf8'));

const PROC = {
  'PROC-01': 'Merchant Onboarding', 'PROC-02': 'Payment Processing & Payouts',
  'PROC-03': 'Chargebacks & Disputes', 'PROC-04': 'Transaction Monitoring (AML)',
  'PROC-05': 'Core Cloud Infrastructure', 'PROC-06': 'Identity & Access Management',
  'PROC-07': 'Vendor & Outsourcing Management', 'PROC-08': 'Reconciliation & Safeguarding',
  'PROC-09': 'Customer Support', 'PROC-10': 'HR Joiner/Mover/Leaver',
  'PROC-11': 'Regulatory Reporting', 'PROC-12': 'Fraud Prevention',
};
const RISK = {
  '6.2.4': 'Misuse of Privileges', '7.1.3': 'Accounting, Reconciliation & Settlement Errors',
  '7.3.1': 'Outsourcing & Third-Party Vendor Failures', '3.1.2': 'Health & Workplace Safety',
};

// ---- group risk_feed evidence by (process_id, risk_id) ----
const evidence = new Map();
for (const r of riskFeed) {
  if (!r.process_id || !r.risk_id) continue;
  const key = r.process_id + '|' + r.risk_id;
  const e = evidence.get(key) || { count: 0, total: 0 };
  e.count += 1;
  e.total += Number(r.loss_amount_eur) || 0;
  evidence.set(key, e);
}

// ---- KRI breaches by process_id ----
const kriByProcess = new Map();
for (const k of kriRows) {
  const list = kriByProcess.get(k.process_id) || [];
  list.push(k);
  kriByProcess.set(k.process_id, list);
}

const eur = n => '€' + Math.round(n).toLocaleString('en-GB');

const results = rcsaRows.map(row => {
  const key = row.process_id + '|' + row.risk_id;
  const ev = evidence.get(key) || { count: 0, total: 0 };
  const kris = kriByProcess.get(row.process_id) || [];
  const breachedKris = kris.filter(k => k.breached);
  const flags = [];

  if (row.owner_answer === 'not_applicable' && ev.count > 0) {
    flags.push({
      type: 'applicability_contradiction',
      severity: 'red',
      detail: `${ev.count} loss event(s) totaling ${eur(ev.total)} already recorded against a risk marked "not applicable"`,
    });
  } else if (row.owner_answer === 'applicable' && row.control_type && row.control_type !== 'none' && ev.count > 0) {
    flags.push({
      type: 'control_not_effective',
      severity: 'amber',
      detail: `${ev.count} loss event(s) totaling ${eur(ev.total)} occurred despite the stated ${row.control_type} control`,
    });
  }

  if (ev.count === 0 && breachedKris.length > 0) {
    for (const k of breachedKris) {
      flags.push({
        type: 'leading_indicator',
        severity: 'amber',
        detail: `KRI "${k.metric_name}" breached: ${k.current_value} vs threshold ${k.threshold_value} (${k.direction}) -- no loss event yet, early warning only`,
      });
    }
  }

  const proposedStatus = flags.some(f => f.severity === 'red') ? 'Red (proposed)'
    : flags.length > 0 ? 'Amber (proposed)'
    : row.status + ' (unchanged)';

  return { row, evidence: ev, flags, proposedStatus };
});

// ---- console report ----
const RESET = '\x1b[0m', BOLD = '\x1b[1m', RED = '\x1b[31m', AMBER = '\x1b[33m', GREEN = '\x1b[32m', DIM = '\x1b[2m';
console.log(BOLD + '\nRCSA & KRI Challenge Engine -- local prototype run' + RESET);
console.log(DIM + '(reads this repo\'s own risk_feed sample -- not the live n8n workflow)\n' + RESET);

for (const r of results) {
  const label = `${r.row.process_id} ${PROC[r.row.process_id] || ''} / ${r.row.risk_id} ${RISK[r.row.risk_id] || ''}`;
  console.log(BOLD + label + RESET);
  console.log(`  RCSA says: ${r.row.owner_answer}, control: ${r.row.control_type}, current status: ${r.row.status}`);
  console.log(`  Evidence: ${r.evidence.count} loss event(s), ${eur(r.evidence.total)} total`);
  if (r.flags.length === 0) {
    console.log(GREEN + '  -> consistent, no change proposed' + RESET);
  } else {
    for (const f of r.flags) {
      const color = f.severity === 'red' ? RED : AMBER;
      console.log(color + `  -> FLAG (${f.type}): ${f.detail}` + RESET);
    }
    console.log(`  Proposed status: ${r.proposedStatus} -- for a human reviewer to confirm`);
  }
  console.log('');
}

const flagged = results.filter(r => r.flags.length > 0).length;
console.log(BOLD + `${flagged} of ${results.length} RCSA rows flagged for review.\n` + RESET);

// ---- HTML output, styled like the live dashboard (same palette as build_dashboard.js) ----
if (outHtmlPath) {
  const rowsHtml = results.map(r => {
    const badge = r.flags.length === 0 ? '<span class="b green">CONSISTENT</span>'
      : r.flags.some(f => f.severity === 'red') ? '<span class="b red">CONTRADICTION</span>'
      : '<span class="b amber">FLAGGED</span>';
    const flagList = r.flags.map(f => `<div class="small muted">&bull; ${f.detail}</div>`).join('') || '<div class="small muted">&mdash;</div>';
    return `<tr class="${r.flags.length ? 'over' : ''}">
      <td>${r.row.process_id}<br><span class="small muted">${PROC[r.row.process_id] || ''}</span></td>
      <td>${r.row.risk_id}<br><span class="small muted">${RISK[r.row.risk_id] || ''}</span></td>
      <td>${r.row.owner_answer}</td>
      <td class="r">${r.evidence.count}</td>
      <td class="r">${eur(r.evidence.total)}</td>
      <td>${badge}</td>
      <td>${flagList}</td>
      <td>${r.proposedStatus}</td>
    </tr>`;
  }).join('\n');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>RCSA Consistency -- local prototype</title>
<style>
body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;margin:0;background:#0d1117;color:#e2e6f0}
header{background:#131a2b;border-bottom:1px solid #1f2740;color:#fff;padding:18px 28px}
header h1{font-size:19px;margin:0;font-weight:700} header .muted{color:#8891a8;font-size:13px;margin-top:4px}
main{padding:24px 28px}
h2{font-size:14px;margin:0 0 12px;color:#aeb6cc;text-transform:uppercase;letter-spacing:.05em;font-weight:700}
table{width:100%;border-collapse:collapse;background:#161d2e;border-radius:10px;overflow:hidden;font-size:13px;border:1px solid #232c45}
th{background:#1b2338;text-align:left;padding:9px 10px;font-size:11px;color:#8891a8;text-transform:uppercase;letter-spacing:.04em;font-weight:600}
td{padding:9px 10px;border-top:1px solid #1f2740;vertical-align:top;color:#dfe4f2}
td.r,th.r{text-align:right;white-space:nowrap}
tr.over td{background:#2a1a1e}
.muted{color:#8891a8} .small{font-size:11.5px}
.b{display:inline-block;font-size:10px;font-weight:700;padding:3px 8px;border-radius:10px;letter-spacing:.02em}
.b.red{background:#eb5757;color:#fff}.b.amber{background:#f2994a;color:#1a1200}.b.green{background:#27ae60;color:#fff}
footer{padding:18px 28px 32px;font-size:11.5px;color:#6b7694;border-top:1px solid #1f2740;margin-top:16px}
</style></head><body>
<header><h1>RCSA Consistency -- local prototype</h1>
<div class="muted">Design extension, not wired into the live Part B dashboard. Run with challenge_engine.js against this repo's own risk_feed sample.</div></header>
<main>
<h2>RCSA rows checked against risk_feed evidence</h2>
<table>
<tr><th>Process</th><th>Risk</th><th>Owner answer</th><th class="r">Loss events</th><th class="r">Total &euro;</th><th>Result</th><th>Why</th><th>Proposed status</th></tr>
${rowsHtml}
</table>
</main>
<footer>AI Operational Risk Intelligence &mdash; Project 5, Round 2 &mdash; ${flagged} of ${results.length} rows flagged. Local prototype run, not a live n8n execution.</footer>
</body></html>`;

  fs.writeFileSync(outHtmlPath, html);
  console.log(`HTML written to ${outHtmlPath} (${html.length} bytes)`);
}
