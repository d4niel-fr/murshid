// Compile the existing workspace packages and extensionless imports for Supabase's Deno runtime.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const store = join(root, 'node_modules/.pnpm');
const require = createRequire(import.meta.url);
const dir = readdirSync(store).filter(d => /^esbuild@\d/.test(d)).sort().pop();
if (!dir) throw new Error('Run pnpm install before building Edge Functions');
const { build } = require(join(store, dir, 'node_modules/esbuild'));
const webPush = require('../package.json').dependencies['web-push'];
await build({
  absWorkingDir: root, entryPoints: ['apps/api/src/edge-jobs.ts'],
  outfile: 'supabase/functions/_shared/jobs.js',
  bundle: true, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'info',
  banner: { js: "import { Buffer } from 'node:buffer';" },
  plugins: [{
    name: 'deno-web-push',
    setup(b) {
      b.onResolve({ filter: /^web-push$/ }, () => ({ path: 'npm:web-push@' + webPush, external: true }));
    },
  }],
});
