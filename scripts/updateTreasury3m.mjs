import { writeFile } from 'node:fs/promises';
import { getFredCsvObservation } from '../src/services/api.js';
import { normalizeCarryTreasury } from '../src/services/cryptoCarryEngine.js';

const observation = await getFredCsvObservation('DGS3MO');
if (!normalizeCarryTreasury(observation, Date.now())) throw new Error('Missing or stale FRED DGS3MO observation');
await writeFile(new URL('../src/data/treasury3m.json', import.meta.url), JSON.stringify(observation) + '\n');
