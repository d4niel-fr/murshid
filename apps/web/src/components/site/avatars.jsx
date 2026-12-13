/* Small drawn avatars for the demo students. Flat shapes, one light, no faces beyond two eyes, so they read as
   illustrations of made-up people rather than photos or initials. */

const SKIN = ['#f1c9a5', '#d9a77f', '#b97f57', '#8d5a3b'];
const HAIR = ['#1d1a16', '#3b2a1e', '#6b4a2f'];

/* look: skin index, hair index, hair style, background, top colour */
const PEOPLE = {
  'Mariam Khalil': { s: 1, h: 0, style: 'hijab', bg: '#e6ecf7', top: '#2563c9', scarf: '#2f737a' },
  'Omar Siddiqui': { s: 2, h: 0, style: 'short', bg: '#eef2cc', top: '#12110e' },
  'Yusuf Al Amiri': { s: 1, h: 1, style: 'curly', bg: '#f3e6d3', top: '#cb9a56' },
  'Sara Nasser': { s: 0, h: 2, style: 'long', bg: '#e2efee', top: '#2f737a' },
  'Ahmed Rashid': { s: 3, h: 0, style: 'buzz', bg: '#f4e1dc', top: '#b8462c' },
  'Layla Haddad': { s: 0, h: 1, style: 'bun', bg: '#eef2cc', top: '#2563c9' },
  'Ahamed Mehta': { s: 2, h: 0, style: 'curly', bg: '#eef2cc', top: '#12110e' },
  'Priya Menon': { s: 2, h: 0, style: 'long', bg: '#f4e1dc', top: '#12110e' },
  'Zayed Al Mansoori': { s: 2, h: 0, style: 'short', bg: '#e6ecf7', top: '#2f737a' },
  'Ms. Sana Thomas': { s: 1, h: 2, style: 'bun', bg: '#2a2925', top: '#d4e43a' },
  'Ms Huda Saleh': { s: 1, h: 0, style: 'hijab', bg: '#2a2925', top: '#d4e43a', scarf: '#cb9a56' },
};
const hash = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const STYLES = ['short', 'long', 'curly', 'hijab', 'bun', 'buzz'];
const BGS = ['#eef2cc', '#e6ecf7', '#f3e6d3', '#e2efee', '#f4e1dc'];
const TOPS = ['#12110e', '#2563c9', '#2f737a', '#cb9a56', '#b8462c'];

function lookFor(name) {
  if (PEOPLE[name]) return PEOPLE[name];
  const n = hash(name);
  return { s: n % 4, h: (n >> 2) % 3, style: STYLES[(n >> 4) % STYLES.length], bg: BGS[(n >> 7) % BGS.length], top: TOPS[(n >> 9) % TOPS.length], scarf: TOPS[(n >> 11) % TOPS.length] };
}

/** A drawn avatar for a demo student. Decorative: the name is always written next to it. */
export function Avatar({ name, size = 34, className = '' }) {
  const p = lookFor(name);
  const skin = SKIN[p.s]; const hair = HAIR[p.h];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={`ava ${className}`} aria-hidden="true">
      <clipPath id={`ava-${hash(name)}`}><circle cx="20" cy="20" r="20" /></clipPath>
      <g clipPath={`url(#ava-${hash(name)})`}>
        <rect width="40" height="40" fill={p.bg} />
        {p.style === 'long' && <path d="M10 18c0-7 4.5-11 10-11s10 4 10 11v13H10z" fill={hair} />}
        {p.style === 'hijab' && <path d="M8.5 21c0-8 5-13 11.5-13s11.5 5 11.5 13v19h-23z" fill={p.scarf} />}
        {/* shoulders */}
        <path d="M5 40c1.5-7 7.5-10.5 15-10.5S33.5 33 35 40z" fill={p.top} />
        <rect x="17" y="24" width="6" height="6" rx="2" fill={skin} />
        {/* head */}
        <ellipse cx="20" cy="18.5" rx="7" ry="8" fill={skin} />
        {p.style === 'hijab' && <path d="M12.6 17.5c.4-5.6 3.4-8.7 7.4-8.7s7 3.1 7.4 8.7c-1.6-3-4.4-4.6-7.4-4.6s-5.8 1.6-7.4 4.6z" fill={p.scarf} />}
        {p.style === 'short' && <path d="M12.8 17.2c-.4-5.6 2.8-8.9 7.4-8.9 4.4 0 7.4 2.9 7 8.4-1-2.6-3-3.9-5.4-4.2-1.6 1.4-5.2 2.4-9 4.7z" fill={hair} />}
        {p.style === 'buzz' && <path d="M13 16.4c.2-5 3-7.6 7-7.6s6.8 2.6 7 7.6c-2-2.3-4.4-3.2-7-3.2s-5 .9-7 3.2z" fill={hair} />}
        {p.style === 'curly' && <g fill={hair}><circle cx="14" cy="13.5" r="3.4" /><circle cx="18" cy="10.6" r="3.6" /><circle cx="22.6" cy="10.6" r="3.6" /><circle cx="26.2" cy="13.8" r="3.2" /><circle cx="12.9" cy="17" r="2.2" /><circle cx="27.2" cy="17.2" r="2" /></g>}
        {p.style === 'long' && <path d="M12.6 18c0-6 3.2-9.4 7.4-9.4 4.4 0 7.6 3.4 7.4 9.4-2.4-1.4-4.6-3.6-5.6-6-1.8 3-5 5-9.2 6z" fill={hair} />}
        {p.style === 'bun' && <g fill={hair}><circle cx="20" cy="7.6" r="3.6" /><path d="M12.8 17.4c0-5.6 3-8.7 7.2-8.7s7.2 3.1 7.2 8.7c-2-2.8-4.4-4-7.2-4s-5.2 1.2-7.2 4z" /></g>}
        {/* eyes */}
        <circle cx="17.3" cy="19.4" r="1" fill="#1d1a16" /><circle cx="22.7" cy="19.4" r="1" fill="#1d1a16" />
      </g>
    </svg>
  );
}

/** Small icons used in place of text symbols. */
export const Check = ({ size = 12 }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true"><path d="M3.5 8.4 6.6 11.4 12.6 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
