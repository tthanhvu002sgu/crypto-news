import { writeFile } from 'node:fs/promises';
import { loadOkxPositioning } from '../src/services/okxPositioningSource.js';

const output = process.argv[2];
if (!output) throw new Error('An output path is required.');

const [hourly, daily] = await Promise.all([loadOkxPositioning('7D'), loadOkxPositioning('90D')]);
if (!hourly.length || !daily.length) throw new Error('OKX did not supply both history intervals.');

await writeFile(output, `${JSON.stringify({ hourly, daily })}\n`);
console.log(`OKX snapshot includes ${hourly.length} hourly and ${daily.length} daily points.`);
