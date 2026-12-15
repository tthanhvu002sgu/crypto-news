import { readFile, writeFile } from 'node:fs/promises';
import { pairSupply } from '../src/services/btcSupply.js';

const file = new URL('../src/data/btcSupply.json', import.meta.url);
const previous = await readFile(file, 'utf8').then(JSON.parse).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return { rows: [] };
});
const today = new Date().toISOString().slice(0, 10);
const verifyOnly = process.env.VERIFY_ONLY === 'true';
if (!verifyOnly && previous.checked === today) {
  console.log('Already updated', today);
} else {
  const [profits, losses] = await Promise.all(['supply-profit', 'supply-loss'].map(async name => {
    const response = await fetch('https://bitcoin-data.com/v1/' + name, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(name + ': ' + response.status);
    return response.json();
  }));
  const rows = pairSupply(profits, losses, today);
  const latest = rows.at(-1)?.[0];
  if (rows.length < 1450 || latest < previous.rows.at(-1)?.[0] ||
      Date.parse(today) - Date.parse(latest) > 2 * 86400000) {
    throw new Error('Incomplete or stale BGeometrics history. Keeping previous snapshot.');
  }
  if (!verifyOnly) {
    await writeFile(file, '{"checked":"' + today + '","rows":[\n' + rows.map(row => JSON.stringify(row)).join(',\n') + '\n]}\n');
  }
  console.log(rows.length, rows.at(-1));
}
