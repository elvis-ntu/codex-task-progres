import fs from 'node:fs';
import readline from 'node:readline';

// Use separate, fresh Codex sessions with the same model, prompt and environment.
// Only cumulative usage counters are read; prompts, filenames inside logs and model outputs are never printed.
const fields = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens', 'total_tokens'];
async function usage(file) {
  const input = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  let latest;
  for await (const line of input) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type !== 'event_msg' || event.payload?.type !== 'token_count') continue;
    const total = event.payload.info?.total_token_usage;
    if (total && fields.every(key => Number.isSafeInteger(total[key]) && total[key] >= 0)) {
      latest = Object.fromEntries(fields.map(key => [key, total[key]]));
    }
  }
  if (!latest) throw new Error('No compatible cumulative token_count event');
  return latest;
}
if (process.argv.length !== 4) {
  console.error('Usage: node scripts/compare-codex-usage.mjs <fresh-off-session.jsonl> <fresh-on-session.jsonl>');
  process.exitCode = 1;
} else {
  try {
    const [off, on] = await Promise.all(process.argv.slice(2).map(usage));
    console.table(Object.fromEntries(fields.map(key => [key, { off: off[key], on: on[key], difference: on[key] - off[key] }])));
    console.log('Observed cumulative session usage; differences are not a causal estimate from a single stochastic run. Cached and reasoning counters may overlap other totals.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
