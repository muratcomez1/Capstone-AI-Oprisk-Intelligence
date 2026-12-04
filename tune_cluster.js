const fs = require('fs');
const rows = JSON.parse(fs.readFileSync('risk_feed.json','utf8'));
const synth = JSON.parse(fs.readFileSync('synthetic_narratives.json','utf8'));
const FORWARD = ['Regulatory Change','Change Request','Threat Alert'];
const isLoss = r => /^Loss Event/.test(r.work_type);

const STOP = new Set(`the a an to of in in on for and or is was were by with that this which due caused
because after from its it at as not be been before over one two three so did has have had into out
than then when while during per such used use gap issue also same process system account payment
change review control service customer team report error manual step time day days week weeks month
months amount batch file update required routine internal external schedule scheduled policy request
approval identified caught delayed delaying resulted result impact following within found active
remained missing incorrect correct several single multiple additional standard regular quarterly
monthly annual pattern queue flagged detected triggered following rights right grants grant left
reset default open before several caused caught before during role role-change update updated vendor
vendors payments group groups member staff following outage reporting reported reports two first last
went being there their having does production live down make made full part way still yet upon`.split(/\s+/));

function kw(text){
  return new Set(String(text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/)
    .filter(w=>w.length>3 && !STOP.has(w)));
}

const byKey = {};
for (const r of rows) { if(!byKey[r.ticket_key] || r.id>byKey[r.ticket_key].id) byKey[r.ticket_key]=r; }
const uniq = Object.values(byKey);
const text = [];
for (const r of uniq) {
  const isFwd = FORWARD.includes(r.work_type);
  const t = isFwd ? r.scenario : r.root_cause;
  const riskId = isFwd ? String(r.risk_ids||'').split(',')[0].trim() : r.risk_id;
  if (t && riskId) text.push({ticket_key:r.ticket_key, risk_id:riskId, process_id:r.process_id, root_cause:t, real:true});
}
for (const n of synth) text.push({ticket_key:n.ticket_key, risk_id:n.risk_id, process_id:n.process_id, root_cause:n.root_cause, real:false});
for (const t of text) t.kw = kw(t.root_cause);

for (const THRESH of [2,3,4]) {
  const parent = text.map((_,i)=>i);
  const find = i => { while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];} return i; };
  const union = (i,j) => { const a=find(i),b=find(j); if(a!==b) parent[a]=b; };
  for (let i=0;i<text.length;i++) for (let j=i+1;j<text.length;j++){
    const a=text[i], b=text[j];
    const l1a=(a.risk_id||'').split('.')[0], l1b=(b.risk_id||'').split('.')[0];
    if (l1a===l1b && a.process_id===b.process_id) continue;
    let shared=0; for(const w of a.kw) if(b.kw.has(w)) shared++;
    if (shared>=THRESH) union(i,j);
  }
  const groups={};
  text.forEach((t,i)=>{const r=find(i); (groups[r]=groups[r]||[]).push(t);});
  const clusters = Object.values(groups).filter(c=>c.length>=2);
  console.log(`--- THRESHOLD ${THRESH}: ${clusters.length} clusters ---`);
  for (const c of clusters) console.log('  size',c.length,':', c.map(t=>t.ticket_key).join(', '));
}
