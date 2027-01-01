// Optional private desktop preview. No third-party font files are copied
// into the source tree or any export. Only the named local faces are served.
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const folder =
  process.env.MURSHID_FONT_DIR ||
  (process.platform === 'darwin' && '/Applications/Granola.app/Contents/Resources/ui-media');
const faces = {
  'melange-book': /^kmrmelangegrotesk-book(?:-[\w-]+)?\.woff2$/i,
  'melange-regular': /^kmrmelangegrotesk-regular(?:-[\w-]+)?\.woff2$/i,
  'melange-medium': /^kmrmelangegrotesk-medium(?:-[\w-]+)?\.woff2$/i,
  'melange-semibold': /^kmrmelangegrotesk-semibold(?:-[\w-]+)?\.woff2$/i,
  quadrant: /^quadrantnotepad-regular(?:-[\w-]+)?\.woff2$/i,
};
export async function localFaces() {
  if (!folder) return new Map();
  const files = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const entries = new Map();
  for (const [name, pattern] of Object.entries(faces)) {
    const item = files.find((entry) => entry.isFile() && pattern.test(entry.name));
    if (!item) continue;
    const data = await readFile(resolve(folder, item.name)).catch(() => null);
    if (data?.toString('ascii', 0, 4) === 'wOF2') entries.set('/type/' + name + '.woff2', data);
  }
  return entries;
}

export const localTypography = [
  ['melange-book', '350'],
  ['melange-regular', '400'],
  ['melange-medium', '500'],
  ['melange-semibold', '550 900'],
  ['quadrant', '100 900'],
]
  .map(
    ([name, weight]) =>
      '@font-face{font-family:"' +
      (name === 'quadrant' ? 'Quadrant Notepad' : 'KMR Melange Grotesk') +
      '";font-weight:' +
      weight +
      ';font-display:swap;src:url("/type/' +
      name +
      '.woff2") format("woff2")}',
  )
  .join('');
