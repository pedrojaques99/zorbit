// `npm run detect` — prints the mice on this machine, most likely first. `--json` for machines.
import { detectMice } from './detect/index.js';

const mice = detectMice();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(mice, null, 2));
} else if (!mice.length) {
  console.log('No mouse found (detection runs on Windows for now).');
} else {
  for (const [i, m] of mice.entries()) {
    const pct = Math.round(m.confidence * 100);
    const buttons = m.declaredButtons && m.declaredButtons !== m.likelyButtons ? `${m.likelyButtons} buttons (declares ${m.declaredButtons})` : `${m.likelyButtons} buttons`;
    console.log(`${i === 0 ? '→' : ' '} ${m.vendor} ${m.model}  [${m.id}, ${m.connection}]  ${buttons}  ${pct}%${m.why.length ? `  · ${m.why.join(', ')}` : ''}`);
  }
}
