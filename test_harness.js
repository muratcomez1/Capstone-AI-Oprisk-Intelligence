// Runs the Code node locally with fake $input and $('Webhook') objects.
const fs = require('fs');
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const code = fs.readFileSync(process.argv[3], 'utf8');
const $input = { all: () => rows.map(r => ({ json: r })) };
const $ = name => ({ first: () => ({ json: { webhookUrl: 'https://example.app.n8n.cloud/webhook/risk-dashboard' } }) });
const fn = new Function('$input', '$', code);
const out = fn($input, $);
fs.writeFileSync(process.argv[4], out[0].json.html);
console.log('items:', out.length, 'html length:', out[0].json.html.length);
