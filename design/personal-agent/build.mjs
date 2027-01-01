// The design runs independently of the deployed web app. Never writes dist/judges.
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));
const project = resolve(root, 'design/personal-agent');
const web = resolve(root, 'apps/web');
const out = resolve(root, 'dist/personal-agent');
const api = createRequire(resolve(root, 'apps/api/package.json'));
const { build } = createRequire(api.resolve('tsx'))('esbuild');
const assets = resolve(web, 'public/classroom');
const encode = async (file) => (await readFile(resolve(assets, file))).toString('base64');
const text = (file) => readFile(file, 'utf8');
const licenses = (
  await Promise.all([
    ...['dm-sans', 'ibm-plex-sans-arabic', 'newsreader'].map((name) =>
      text(resolve(assets, name + '-license.txt')),
    ),
    ...['react', 'react-dom', 'fflate', 'three'].map((name) => text(resolve(web, 'node_modules', name, 'LICENSE'))),
  ])
).join('\n\n');
await mkdir(out, { recursive: true });
const favicon = (await readFile(resolve(project, 'src/clay/icons/chat.webp'))).toString('base64');
const fonts = [
  ['Newsreader', 'newsreader-latin-wght-normal.woff2', '200 800'],
  ['DM Sans', 'dm-sans-latin-wght-normal.woff2', '100 1000'],
  ['IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-arabic-400-normal.woff2', '400'],
  ['IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-arabic-600-normal.woff2', '500 800'],
];
const fontCss = (
  await Promise.all(
    fonts.map(
      async ([family, name, weight]) =>
        '@font-face{font-family:"' +
        family +
        '";font-weight:' +
        weight +
        ';font-display:swap;src:url(data:font/woff2;base64,' +
        (await encode(name)) +
        ') format("woff2")}',
    ),
  )
).join('');
const base = {
  absWorkingDir: project,
  entryPoints: ['src/App.tsx'],
  bundle: true,
  write: false,
  minify: true,
  platform: 'browser',
  outfile: resolve(out, 'conversation.js'),
  nodePaths: [resolve(web, 'node_modules')],
  loader: { '.png': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
  alias: {
    'lucide-react': resolve(project, 'src/clay/glyphs/index.tsx'),
    '@murshid/core': resolve(root, 'packages/core/src'),
  },
  tsconfig: resolve(web, 'tsconfig.json'),
  target: ['safari16', 'chrome108'],
  jsx: 'automatic',
  charset: 'utf8',
  legalComments: 'eof',
};
for (const filename of ['index.html', 'Murshid offline.html', 'Murshid motion.html', 'Murshid studio.html']) {
  const studio = filename === 'Murshid studio.html';
  const online = filename === 'index.html',
    motion = filename === 'Murshid motion.html';
  const result = await build({
    ...base,
    ...(studio && { entryPoints: ['src/Studio.tsx'] }),
    ...(motion && { entryPoints: ['src/Motion.tsx'] }),
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env.NEXT_PUBLIC_JUDGES_AI': online ? '"hosted"' : '"local"',
      'process.env.NEXT_PUBLIC_SITE_URL': '""',
    },
  });
  const code = result.outputFiles
    .find((x) => x.path.endsWith('.js'))
    .text.replaceAll('</script', '<\\/script');
  const css = fontCss + result.outputFiles.find((x) => x.path.endsWith('.css')).text;

  if (/(?:sb_secret_|sk-proj-|eyJhbGciOi|SUPABASE_SERVICE_ROLE_KEY|MURSHID_AI_CODE|\/Users\/)/.test(code))
    throw Error('Private value in a preview file');
  const sha = createHash('sha256').update(code).digest('base64');
  const policy =
    "default-src 'none'; script-src 'sha256-" +
    sha +
    "'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src " +
    (online ? "'self'" : "'none'") +
    "; object-src 'none'; base-uri 'none'; form-action 'none'";
  const doc =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><meta http-equiv="Content-Security-Policy" content="' +
    policy +
    '"><title>Murshid · ' +
    (studio ? 'Clay studio' : motion ? 'Motion study' : 'After school') +
    '</title><link rel="icon" href="data:image/webp;base64,' +
    favicon +
    '"><style>' +
    css +
    '</style></head><body><div id="root"></div><script>' +
    code +
    '</script></body></html>\n<!-- License notices\n' +
    licenses.replaceAll('--', '- -') +
    '\n-->';
  await writeFile(resolve(out, filename), doc);
  console.log(
    (online ? 'Interactive' : studio ? 'Studio' : motion ? 'Motion' : 'Offline') +
      ' preview built, ' +
      Math.round(Buffer.byteLength(doc) / 1024) +
      ' KB',
  );
}
await writeFile(resolve(out, 'References.html'), await text(resolve(project, 'References.html')));

for (const name of ['COMPONENTS.html', 'LAYOUT.html']) {
  const html = await text(resolve(project, 'study', name));
  const content = html
    .replaceAll('../References.html', './References.html')
    .replace(
      '../../../apps/web/public/classroom/dm-sans-latin-wght-normal.woff2',
      'data:font/woff2;base64,' + (await encode('dm-sans-latin-wght-normal.woff2')),
    );
  await writeFile(
    resolve(out, name),
    content +
      (name === 'COMPONENTS.html'
        ? '\n<!--\n' + (await text(resolve(assets, 'dm-sans-license.txt'))).replaceAll('--', '- -') + '\n-->'
        : ''),
  );
}
