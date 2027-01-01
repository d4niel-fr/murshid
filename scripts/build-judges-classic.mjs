// The hosted demo talks only to its own API. The downloadable build stays offline.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../apps/web');
// Retain the earlier walkthrough without overwriting the live demo's files.
const out = resolve(here, '../dist/classic/judges');
const api = createRequire(resolve(here, '../apps/api/package.json'));
// Use the exact esbuild instance installed for the workspace TS runner.
const { build } = createRequire(api.resolve('tsx'))('esbuild');
const publicDir = root + '/public/classroom';
const fonts = [
  'dm-sans-latin-wght-normal.woff2',
  'inter-latin-wght-normal.woff2',
  'newsreader-latin-wght-normal.woff2',
  'ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'ibm-plex-sans-arabic-arabic-600-normal.woff2',
];
const pics = ['bot', 'desk', 'study', 'dates', 'scope', 'creek'];
const get = (f) => readFileSync(f, 'utf8');
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12);
const assets = Object.fromEntries(
  pics.map((n) => [
    n,
    'data:image/webp;base64,' + readFileSync(publicDir + '/' + n + '.webp').toString('base64'),
  ]),
);
const licenses = ['react', 'react-dom', 'lucide-react', 'fflate']
  .map((lib) => lib + '\n' + get(root + '/node_modules/' + lib + '/LICENSE'))
  .concat(
    ['dm-sans', 'inter', 'newsreader', 'ibm-plex-sans-arabic'].map(
      (f) => f + '\n' + get(publicDir + '/' + f + '-license.txt'),
    ),
  )
  .join('\n\n');
mkdirSync(out + '/classroom', { recursive: true });
const entry =
  "import {createRoot} from 'react-dom/client';import JudgeDesk from './src/components/judges/JudgeDesk';createRoot(document.getElementById('app')).render(<JudgeDesk/>);";
const settings = {
  stdin: { contents: entry, resolveDir: root, loader: 'tsx', sourcefile: 'desk-entry.tsx' },
  minify: true,
  bundle: true,
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.NEXT_PUBLIC_SITE_URL': '""',
    'process.env.NEXT_PUBLIC_JUDGES_AI': '"hosted"',
  },
  platform: 'browser',
  target: ['safari16', 'chrome108'],
  outfile: out + '/murshid.js',
  external: ['/classroom/*'],
  tsconfig: root + '/tsconfig.json',
  metafile: true,
  legalComments: 'eof',
  write: false,
  charset: 'utf8',
};
const policy =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const file = (n, s) => writeFileSync(out + '/' + n, s);
const page = (icon, styles, script, csp) =>
  '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0c0c0c"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="' +
  csp +
  '"><title>Murshid · A student’s week</title><meta name="description" content="Plan a report, check a class deadline and control school sources. Try all three roles without signing in."><link rel="icon" type="image/webp" href="' +
  icon +
  '">' +
  styles +
  '</head>\n<body><div id="app"><noscript>Enable JavaScript to plan the sample week. يرجى تمكين جافا سكريبت لتجربة الجدول.</noscript></div>' +
  script +
  '</body></html>\n';
const cssBase =
  'html,body{margin:0;padding:0;background:#0c0c0c}body{min-width:0}*,*:before,*:after{box-sizing:border-box}button,input,textarea,select{font:inherit;color:inherit}button{background:none;border:0;padding:0}button:enabled{cursor:pointer}a{color:inherit}';
const result = await build(settings);
const code = result.outputFiles.find((x) => x.path.endsWith('.js')).text;
const style = cssBase + result.outputFiles.find((x) => x.path.endsWith('.css')).text;
if (/(?:sb_secret_|sk-proj-|eyJhbGciOi|SUPABASE_SERVICE_ROLE_KEY|MURSHID_AI_CODE|\/Users\/)/.test(code))
  throw Error('Unexpected private value in demo');
const js = 'murshid.' + hash(code) + '.js',
  css = 'murshid.' + hash(style) + '.css';
file(js, code);
file(css, style);
file(
  'index.html',
  page(
    '/classroom/bot.webp',
    '<link rel="preload" href="/classroom/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/' +
      css +
      '">',
    '<script src="/' + js + '"></script>',
    policy,
  ),
);
file('licenses.txt', licenses);
mkdirSync(out + '/api', { recursive: true });
copyFileSync(resolve(here, 'judges/judge.mjs'), out + '/api/judge.js');
file('package.json', JSON.stringify({ private: true, type: 'module' }));
for (const f of [...pics.map((n) => n + '.webp'), ...fonts])
  copyFileSync(publicDir + '/' + f, out + '/classroom/' + f);
file('robots.txt', 'User-agent: *\nDisallow: /\n');
file(
  'vercel.json',
  JSON.stringify(
    {
      framework: null,
      headers: [
        {
          source: '/murshid.:hash.js',
          headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
        },
        {
          source: '/murshid.:hash.css',
          headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
        },
        {
          source: '/classroom/:file*',
          headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
        },
        {
          source: '/(.*)',
          headers: Object.entries({
            'X-Content-Type-Options': 'nosniff',
            'X-Robots-Tag': 'noindex, nofollow',
            'Referrer-Policy': 'no-referrer',
            'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
            'Content-Security-Policy': policy + "; frame-ancestors 'none'",
            'X-Frame-Options': 'DENY',
          }).map(([key, value]) => ({ key, value })),
        },
      ],
      rewrites: [{ source: '/judges', destination: '/index.html' }],
    },
    null,
    2,
  ),
);
writeFileSync(resolve(out, '../judges-meta.json'), JSON.stringify(result.metafile, null, 2));
// A strict allow-list for deploys prevents bundler metadata, credentials and stale
// JS from an older build entering the upload even when dist/ already exists.
writeFileSync(
  resolve(out, '../judges-assets.json'),
  JSON.stringify(
    [
      'index.html',
      'api/judge.js',
      'package.json',
      'vercel.json',
      'robots.txt',
      'licenses.txt',
      js,
      css,
      ...[...pics.map((n) => n + '.webp'), ...fonts].map((name) => 'classroom/' + name),
    ],
    null,
    2,
  ),
);
console.log(js, statSync(out + '/' + js).size, css, statSync(out + '/' + css).size);
const offlineResult = await build({
  ...settings,
  define: { ...settings.define, 'process.env.NEXT_PUBLIC_JUDGES_AI': '""' },
  plugins: [
    {
      name: 'local-assets',
      setup(b) {
        b.onLoad({ filter: /JudgeDesk\.tsx$/ }, ({ path }) => {
          const source = get(path);
          const rendered = source.replace(
            /const img\s*=\s*[^;]+;/,
            'const img=(name:string)=>(' + JSON.stringify(assets) + ')[name];',
          );
          if (rendered === source) throw Error('Offline image mapping failed');
          return { contents: rendered, loader: 'tsx' };
        });
      },
    },
  ],
});
const offlineJS = offlineResult.outputFiles
  .find((x) => x.path.endsWith('.js'))
  .text.replace(/<\/script/gi, '<\\/script');
const localStyle = fonts.reduce(
  (css, font) =>
    css.replaceAll(
      '/classroom/' + font,
      'data:font/woff2;base64,' + readFileSync(publicDir + '/' + font).toString('base64'),
    ),
  style,
);
if (localStyle.includes('/classroom/')) throw Error('Unresolved offline asset');
const offlineHTML = page(
  assets.bot,
  '<style>' + localStyle + '</style>',
  '<script>' + offlineJS + '</script>',
  policy
    .replace("script-src 'self'", "script-src 'unsafe-inline'")
    .replace("connect-src 'self'", "connect-src 'none'"),
).replace(
  '</body>',
  '<template id="licenses">' +
    licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
);
writeFileSync(resolve(out, '../Murshid-offline.html'), offlineHTML);
console.log('Offline size', statSync(resolve(out, '../Murshid-offline.html')).size);
