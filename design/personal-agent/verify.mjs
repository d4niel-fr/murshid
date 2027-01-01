// Run the prototype checks against the existing, unmodified week engine.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(root, 'dist/personal-agent');
const req = createRequire(resolve(root, 'apps/api/package.json'));
const { build } = createRequire(req.resolve('tsx'))('esbuild');
await mkdir(out, { recursive: true });
const target = resolve(out, 'checks.mjs');
const sourceRoot = resolve(root, 'design/personal-agent/src');
const tests = (await readdir(sourceRoot, { recursive: true })).filter((f) => f.endsWith('.test.ts')).sort();
await build({
  stdin: {
    resolveDir: sourceRoot,
    contents: tests.map((t) => 'import ' + JSON.stringify('./' + t) + ';').join('\n'),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  tsconfig: resolve(root, 'apps/web/tsconfig.json'),
  nodePaths: [resolve(root, 'apps/web/node_modules')],
  alias: { '@murshid/core': resolve(root, 'packages/core/src') },
  outfile: target,
});
if (!process.argv.includes('--units')) {
  for (const name of ['index.html', 'Murshid offline.html', 'Murshid motion.html', 'Murshid studio.html']) {
    const contents = await readFile(resolve(out, name), 'utf8');
    const script = contents.match(/<script>([\s\S]+?)<\/script>/)?.[1];
    assert.ok(script);
    assert.ok(
      contents.includes("script-src 'sha256-" + createHash('sha256').update(script).digest('base64') + "'"),
    );
    assert.ok(contents.includes("connect-src '" + (name === 'index.html' ? 'self' : 'none') + "'"));
    assert.doesNotMatch(contents, /<(?:img|script)[^>]+src=["']https?:/);
    assert.doesNotMatch(contents, /cdn\.subframe|\.supabase\.co|sk-proj-|\/Users\//);
  }
  const study = await readFile(resolve(out, 'References.html'), 'utf8');
  const images = [...study.matchAll(/<img\s+src="(https:\/\/[^"]+)"/g)];
  assert.equal(new Set(images.map((match) => match[1])).size, 22);
  assert.equal(study.match(/href="https:\/\/github.com\//g)?.length, 4);
}
await import(pathToFileURL(target).href);
