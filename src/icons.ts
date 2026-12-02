// Original 12x12 pixel-art icons, one per category. '.' = transparent.
const PAL: Record<string, string> = {
  k: '#1e1e1e', g: '#4a8a3a', d: '#2a2a2a', b: '#3b6fb5', B: '#7fa7e0', s: '#e8b48a', o: '#e07b2a', O: '#f2a65a',
  r: '#b5483b', R: '#7a2e26', t: '#3a9a8a', T: '#2a7064', m: '#9aa3ad', M: '#6b737c', f: '#f0a030', w: '#4fa3d9',
  W: '#bfe3f7', e: '#f2d43a', E: '#c9a820', n: '#5a4630', x: '#f4f4f4', a: '#d23a3a', A: '#ff7a6a', l: '#4a8a3a', c: '#e6e2d3',
}

export const ICONS: Record<string, string[]> = {
  abri: ['............', '.....kk.....', '....kggk....', '....kggk....', '...kggggk...', '...kgddgk...', '..kggddggk..', '..kgddddgk..', '.kggddddggk.', '.kgddddddgk.', 'kkkkkkkkkkkk', '............'],
  couchage: ['....kkkk....', '...kbbbbk...', '..kbkkkkbk..', '..kbksskbk..', '..kbkkkkbk..', '..kbbbbbbk..', '..kbBbbbbk..', '..kbBbbbbk..', '..kbbbbbbk..', '...kbbbbk...', '....kkkk....', '............'],
  matelas: ['............', '............', '..kkkkkkkk..', '.kOOOOOOOOk.', '.kooooooook.', '.kOOOOOOOOk.', '.kooooooook.', '.kOOOOOOOOk.', '.kooooooook.', '..kkkkkkkk..', '............', '............'],
  sac: ['....kkkk....', '...kk..kk...', '..kkkkkkkk..', '.krrrrrrrrk.', '.krRRRRRRrk.', '.krRrrrrRrk.', '.krRRRRRRrk.', '.krrrrrrrrk.', '.krrkkkkrrk.', '.krrkRRkrrk.', '.krrkkkkrrk.', '..kkkkkkkk..'],
  vetement: ['............', '..kkk..kkk..', '.kttTkkTttk.', 'kttttttttttk', 'kttkttttkttk', 'kkkttttttkkk', '..kttttttk..', '..kttttttk..', '..kttTTttk..', '..kttttttk..', '..kkkkkkkk..', '............'],
  cuisine: ['............', '............', '...kkkkkk...', 'kkkmmmmmmkkk', '..kmMmmmmk..', '..kmMmmmmk..', '..kmMmmmmk..', '..kmmmmmmk..', '...kkkkkk...', '............', '...f.ff.f...', '...ffffff...'],
  eau: ['....kkkk....', '....kmmk....', '....kkkk....', '...kWwwwk...', '..kWwwwwwk..', '..kWwwwwwk..', '..kWwwwwwk..', '..kWwwwwwk..', '..kWwwwwwk..', '..kWwwwwwk..', '..kWwwwwwk..', '...kkkkkk...'],
  elec: ['............', '.....kk.....', '...kkkkkk...', '...kmmmmk...', '...kmmmmk...', '...keeeek...', '...keEEek...', '...keeeek...', '...keEEek...', '...keeeek...', '...kkkkkk...', '............'],
  soin: ['............', '....kkkk....', '...k....k...', '.kkkkkkkkkk.', '.kxxxxxxxxk.', '.kxxxrrxxxk.', '.kxrrrrrrxk.', '.kxrrrrrrxk.', '.kxxxrrxxxk.', '.kxxxxxxxxk.', '.kkkkkkkkkk.', '............'],
  nourriture: ['......ll....', '.....nl.....', '..kkkkkkkk..', '.kaAaaaaaak.', 'kaAAaaaaaaak', 'kaAaaaaaaaak', 'kaaaaaaaaaak', 'kaaaaaaaaaak', '.kaaaaaaaak.', '..kaaaaaak..', '...kkkkkk...', '............'],
  divers: ['....kkkk....', '..kkcccckk..', '.kcccccccck.', 'kcccccccacck', 'kccccccaccck', 'kcccccacccck', 'kccccnccccck', 'kcccncccccck', 'kccnccccccck', '.kcccccccck.', '..kkcccckk..', '....kkkk....'],
}

// One SVG path per colour: compact and crisp at any size.
export function iconSvg(cat: string) {
  const rows = ICONS[cat] ?? ICONS.divers
  const paths: Record<string, string> = {}
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.') paths[ch] = (paths[ch] ?? '') + `M${x} ${y}h1v1h-1z`
  }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">${Object.entries(paths).map(([c, d]) => `<path fill="${PAL[c]}" d="${d}"/>`).join('')}</svg>`
}
