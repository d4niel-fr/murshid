import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { get } from 'node:https';
import { assertPublicUrl, isPrivateAddress } from '@murshid/connectors/src/core/net-guard';

const maxBytes = 2 * 1024 * 1024;
type ResponseData = { redirect: string } | { body: string };
type Transport = (u: URL, address: string, signal: AbortSignal) => Promise<ResponseData>;
type Resolve = (host: string) => Promise<{ address: string }[]>;
const refused = () => new Error('calendar unavailable');

// Connect only to the address checked below. Preserve TLS hostname validation and
// SNI without a second DNS lookup, redirects, ambient cookies or proxy credentials.
const read: Transport = (url, address, signal) =>
  new Promise((resolve, reject) => {
    const request = get(
      {
        agent: false,
        hostname: address,
        port: 443,
        servername: url.hostname,
        path: url.pathname + url.search,
        method: 'GET',
        signal,
        headers: {
          Host: url.hostname,
          Accept: 'text/calendar, text/plain;q=0.8',
          'Accept-Encoding': 'identity',
        },
      },
      async (res) => {
        try {
          const status = res.statusCode ?? 0;
          if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
            res.destroy();
            return resolve({ redirect: res.headers.location });
          }
          if (status !== 200 || Number(res.headers['content-length']) > maxBytes) throw refused();
          const parts: Buffer[] = [];
          let size = 0;
          for await (const buf of res) {
            size += buf.length;
            if (size > maxBytes) throw refused();
            parts.push(buf);
          }
          resolve({ body: new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)) });
        } catch {
          res.destroy();
          reject(refused());
        }
      },
    );
    request.once('error', () => reject(refused()));
  });

export async function readCalendarLink(
  raw: string,
  resolve: Resolve = (host) => lookup(host, { all: true, verbatim: false }),
  getBody: Transport = read,
) {
  const signal = AbortSignal.timeout(10000);
  let value = raw.trim().replace(/^webcals?:\/\//i, 'https://');
  const deadline = new Promise<never>((_, reject) =>
    signal.addEventListener('abort', () => reject(refused()), { once: true }),
  );
  for (let i = 0; i < 4; i++) {
    const url = assertPublicUrl(value, ['https:']);
    if (url.port || isIP(url.hostname.replace(/^\[|\]$/g, '')) || url.hash || url.href.length > 4096)
      throw refused();
    const addrs = await Promise.race([resolve(url.hostname), deadline]);
    // Limit IPv6 to public unicast. Never follow a redirect to a local network.
    if (
      !addrs.length ||
      addrs.some(
        ({ address }) =>
          isPrivateAddress(address) ||
          (isIP(address) === 6 && (!/^[23][0-9a-f]{3}:/i.test(address) || /^2002:|^2001:0*:/i.test(address))),
      )
    )
      throw refused();
    const result = await Promise.race([getBody(url, addrs[0].address, signal), deadline]);
    if ('body' in result) {
      const text = result.body.trim();
      if (
        Buffer.byteLength(text) > maxBytes ||
        !/^BEGIN:VCALENDAR\r?\n/i.test(text) ||
        !/\nEND:VCALENDAR$/i.test(text)
      )
        throw refused();
      return text;
    }
    value = new URL(result.redirect, url).href;
  }
  throw refused();
}
