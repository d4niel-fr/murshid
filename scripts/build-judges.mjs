// The installed classroom workspace is a separate application. Keep this
// command and the standalone release directory on the very same chat build.
import '../design/personal-agent/build.mjs';
import { stageJudges } from '../design/personal-agent/stage.mjs';
import { copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dist = new URL('../dist/', import.meta.url);
const files = await stageJudges(fileURLToPath(new URL('judges/', dist)));
await copyFile(new URL('judges/offline.html', dist), new URL('Murshid-offline.html', dist));
await writeFile(new URL('judges-assets.json', dist), JSON.stringify(files, null, 2) + '\n');
console.log('Judges build ready. Only publish the files in dist/judges-assets.json.');
