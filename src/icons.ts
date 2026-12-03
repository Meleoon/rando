// Original 12x12 pixel-art icons. '.' = transparent. Keys of the first block are also category ids.
const PAL: Record<string, string> = {
  k: '#1e1e1e', g: '#4a8a3a', G: '#2f5e27', d: '#2a2a2a', b: '#3b6fb5', B: '#7fa7e0', s: '#e8b48a', o: '#e07b2a', O: '#f2a65a',
  r: '#b5483b', R: '#7a2e26', t: '#3a9a8a', T: '#2a7064', m: '#9aa3ad', M: '#6b737c', f: '#f0a030', w: '#4fa3d9',
  W: '#bfe3f7', e: '#f2d43a', E: '#c9a820', n: '#5a4630', N: '#a0784a', x: '#f4f4f4', a: '#d23a3a', A: '#ff7a6a',
  l: '#4a8a3a', c: '#e6e2d3', v: '#7b4fa8',
}

const BASE: Record<string, string[]> = {
  // --- category defaults ---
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

  // --- abri & couchage ---
  tarp: ['............', '............', '.....kk.....', '....kbbk....', '...kbbbbk...', '..kbbbbbbk..', '.kbbbbbbbbk.', 'kbbbbbbbbbbk', 'n..........n', 'n..........n', 'kkkkkkkkkkkk', '............'],
  hamac: ['............', 'n..........n', 'nk........kn', 'n.k......k.n', 'n..g....g..n', 'n..gg..gg..n', 'n...gggg...n', 'n..........n', 'n..........n', 'n..........n', 'nn........nn', '............'],
  oreiller: ['............', '............', '............', '..kkkkkkkk..', '.kxxxxxxxxk.', '.kxWxxxxxxk.', '.kxxxxxxxxk.', '.kxxxxxxWxk.', '.kxxxxxxxxk.', '..kkkkkkkk..', '............', '............'],
  // --- sacs ---
  sacEtanche: ['...kkkkkk...', '....kkkk....', '..kkkkkkkk..', '..keeeeeek..', '.keeeeeeeek.', '.keEeeeeeek.', '.keEeeeeeek.', '.keeeeeeeek.', '.keeeeeeeek.', '.keeeeeeeek.', '..keeeeeek..', '...kkkkkk...'],
  // --- vêtements ---
  veste: ['............', '...kk..kk...', '..krrkkrrk..', '.krrrmmrrrk.', 'krrrrmmrrrrk', 'krkrrmmrrkrk', 'krkrrmmrrkrk', 'krkrrmmrrkrk', 'kkkrrmmrrkkk', '..krrmmrrk..', '..kkkkkkkk..', '............'],
  pantalon: ['............', '..kkkkkkkk..', '..knnnnnnk..', '..kbbbbbbk..', '..kbbkkbbk..', '..kbbkkbbk..', '..kbbkkbbk..', '..kbbkkbbk..', '..kbbkkbbk..', '..kbbkkbbk..', '..kkkkkkkk..', '............'],
  short: ['............', '............', '..kkkkkkkk..', '..knnnnnnk..', '..kttttttk..', '..kttkkttk..', '..kttkkttk..', '..kkkkkkkk..', '............', '............', '............', '............'],
  bonnet: ['............', '.....xx.....', '.....xx.....', '...kkkkkk...', '..krrrrrrk..', '.krrrrrrrrk.', '.krrrrrrrrk.', '.kxxxxxxxxk.', '.kxrxrxrxrk.', '.kkkkkkkkkk.', '............', '............'],
  casquette: ['............', '............', '............', '....kkkk....', '...kggggk...', '..kggggggk..', '..kggggggk..', '..kkkkkkkkkk', '.......kgggk', '.......kkkkk', '............', '............'],
  gants: ['............', '....kkkk....', '...koooOk...', '...koooOk...', '.kkkoooOk...', 'kooooooOk...', 'kooooooOk...', '.kkooooOk...', '...koooOk...', '...kxxxxk...', '...kkkkkk...', '............'],
  chaussures: ['............', '...kkkk.....', '...kNNk.....', '...kNNk.....', '...kNNk.....', '...kNNkk....', '...kNNNNkk..', '..kNNNNNNNk.', '..kNNNNNNNNk', '..kkkkkkkkkk', '..kdkdkdkdkk', '............'],
  chaussettes: ['............', '...kkkk.....', '...kxxk.....', '...kvvk.....', '...kvvk.....', '...kvvk.....', '...kvvvkk...', '...kvvvvvk..', '...kvvvvvvk.', '....kkkkkk..', '............', '............'],
  lunettes: ['............', '............', '............', '............', '............', 'kkkkkkkkkkkk', 'kddddkkddddk', '.kddk..kddk.', '..kk....kk..', '............', '............', '............'],
  // --- eau & cuisine ---
  filtre: ['.....kk.....', '....kmmk....', '....kmmk....', '...kkkkkk...', '...kMMMMk...', '...kMMMMk...', '...kkkkkk...', '..kwwwwwwk..', '..kwWwwwwk..', '..kwwwwwwk..', '..kwwwwwwk..', '...kkkkkk...'],
  pocheEau: ['............', '..kkkkkkkk..', '..kWWWWWWk..', '..kwwwwwwk..', '..kwwwwwwk..', '..kwWwwwwk..', '..kwwwwwwk..', '..kwwwwwwk..', '...kwwwwkk..', '....kkkk.k..', '.........k..', '........kk..'],
  rechaud: ['....f..f....', '...ffffff...', '..kkkkkkkk..', '.....kk.....', '...kkkkkk...', '..kaaaaaak..', '..kaAaaaak..', '..kaAaaaak..', '..kaaaaaak..', '..kaaaaaak..', '...kkkkkk...', '............'],
  tasse: ['............', '...x.x.x....', '....x.x.....', '............', '..kkkkkkk...', '..kmmmmmkk..', '..kmmmmmk.k.', '..kmmmmmk.k.', '..kmmmmmkk..', '..kmmmmmk...', '...kkkkk....', '............'],
  briquet: ['......f.....', '.....fef....', '.....fef....', '....kmmk....', '....kmMk....', '...kkkkkk...', '...kbbbbk...', '...kbBbbk...', '...kbBbbk...', '...kbbbbk...', '...kbbbbk...', '...kkkkkk...'],
  couteau: ['..........k.', '.........kmk', '........kmk.', '.......kmk..', '......kmk...', '.....kmk....', '....kkk.....', '...knk......', '..knk.......', '.knk........', '.kk.........', '............'],
  cuillere: ['....kkk.....', '...kmmmk....', '...kmmmk....', '...kmmmk....', '....kmk.....', '....kmk.....', '....kmk.....', '....kmk.....', '....kmk.....', '....kmk.....', '....kmk.....', '.....k......'],
  // --- nourriture ---
  lyophilise: ['............', '..kkkkkkkk..', '..kmmmmmmk..', '..kooooook..', '..koxxxxok..', '..koxaaxok..', '..koxxxxok..', '..kooooook..', '..kooooook..', '..kooooook..', '..kkkkkkkk..', '............'],
  barre: ['............', '............', '............', '............', 'kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kbxxxxxxxxbk', 'kbxaaxxaaxbk', 'kbxxxxxxxxbk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk', '............'],
  pain: ['............', '............', '............', '...kkkkkk...', '..kNNNNNNk..', '.kNnNNNnNNk.', 'kNNNnNNNnNNk', 'kNNNNNNNNNNk', 'kNNNNNNNNNNk', '.kkkkkkkkkk.', '............', '............'],
  fromage: ['............', '............', '............', '.........kk.', '.......kkek.', '.....kkeeek.', '...kkeeeeek.', '.kkeeeeeeek.', '.keeEeeeEek.', '.keeeeEeeek.', '.kkkkkkkkkk.', '............'],
  saucisson: ['............', '............', '............', '............', '...kkkkkk...', '.kkRRRRRRkk.', 'kRRxRRRxRRRk', 'kRRRRxRRRxRk', '.kkRRRRRRkk.', '...kkkkkk...', '............', '............'],
  // --- électronique ---
  frontale: ['...e....e...', '.....ee.....', '............', '....kkkk....', '...kmmmmk...', 'kkkkmeemkkkk', 'kvvkmeemkvvk', 'kkkkmmmmkkkk', '....kkkk....', '............', '............', '............'],
  telephone: ['...kkkkkk...', '...kddddk...', '...kWWWWk...', '...kWWWWk...', '...kWWWWk...', '...kWWWWk...', '...kWWWWk...', '...kWWWWk...', '...kWWWWk...', '...kddddk...', '...kdmmdk...', '...kkkkkk...'],
  gps: ['..k.........', '..k.........', '..kkkkkkk...', '..keeeeek...', '..kwwwwwk...', '..kwgwwwk...', '..kwwgwwk...', '..keeeeek...', '..kekekek...', '..keeeeek...', '..kkkkkkk...', '............'],
  appareilPhoto: ['............', '............', '............', '....kkk.....', '.kkkkkkkkkk.', '.kmmmkkkmmk.', '.kmmkWWkmmk.', '.kmmkWbkmmk.', '.kmmmkkmmmk.', '.kkkkkkkkkk.', '............', '............'],
  montre: ['....kkkk....', '....kddk....', '....kddk....', '...kkkkkk...', '..kxxxxxxk..', '..kxxkxxxk..', '..kxxkkkxk..', '..kxxxxxxk..', '...kkkkkk...', '....kddk....', '....kddk....', '....kkkk....'],
  panneauSolaire: ['............', '............', '............', '............', '.kkkkkkkkkk.', '.kbBkbBkbBk.', '.kbbkbbkbbk.', '.kkkkkkkkkk.', '.kbBkbBkbBk.', '.kbbkbbkbbk.', '.kkkkkkkkkk.', '............'],
  // --- orientation ---
  carte: ['............', '.kkkkkkkkkk.', '.kcggcccWck.', '.kgggcacWWk.', '.kcgcacccWk.', '.kccacccgck.', '.kcaccggcck.', '.kaccgggcck.', '.kcccggccck.', '.kkkkkkkkkk.', '............', '............'],
  batons: ['kk........kk', 'kk........kk', '..m......m..', '...m....m...', '....m..m....', '.....mm.....', '.....mm.....', '....m..m....', '...m....m...', '..m......m..', '.m........m.', 'k..........k'],
  jumelles: ['............', '............', '............', '.kkk....kkk.', 'kdddk..kdddk', 'kdddkkkkdddk', 'kdddkmmkdddk', 'kdddkkkkdddk', 'kWWWk..kWWWk', 'kWbWk..kWbWk', '.kkk....kkk.', '............'],
  panneau: ['............', '.kkkkkkkk...', '.kNNNNNNNk..', '.kNkkkkNNNk.', '.kNNNNNNNk..', '.kkkkkkkk...', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '.....nn.....', '...gggggg...'],
  // --- hygiène & secours ---
  pilule: ['............', '............', '............', '..kkkkkkkk..', '.kaaaaxxxxk.', 'kaAaaaxxxxxk', 'kaaaaaxxxxxk', '.kaaaaxxxxk.', '..kkkkkkkk..', '............', '............', '............'],
  cremeSolaire: ['....kkkk....', '....kmmk....', '...kkkkkk...', '...kooook...', '...koeeok...', '...koeeok...', '...kooook...', '...kooook...', '...kooook...', '...kooook...', '...kooook...', '...kkkkkk...'],
  brosseDents: ['....kkk.....', '...kxxk.....', '...kxxk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kbk.....', '....kkk.....'],
  papierToilette: ['............', '............', '..kkkkkkk...', '.kxxxxxxxk..', 'kxxxkkkxxxk.', 'kxxkdddkxxk.', 'kxxxkkkxxxk.', 'kxxxxxxxxxk.', 'kxxxxxxxxxxk', '.kkkkkkkkk..', '............', '............'],
  truelle: ['.....kk.....', '....kNNk....', '....kNNk....', '.....kk.....', '...kkkkkk...', '..kooooook..', '..kooooook..', '..kooooook..', '...kooook...', '....kook....', '.....kk.....', '............'],
  // --- montagne & sécurité ---
  corde: ['............', '...kkkkkk...', '..kNNNNNNk..', '.kNkkkkkkNk.', '.kNkNNNNkNk.', '.kNkNkkNkNk.', '.kNkNkkNkNk.', '.kNkNNNNkNk.', '.kNkkkkkkNk.', '..kNNNNNNk..', '...kkkkkkNN.', '..........N.'],
  mousqueton: ['...kkkkk....', '..kmmmmmk...', '.kmk...kmk..', '.kmk...kmk..', '.kmk..kmk...', '.kmk..kmk...', '.kmk...kmk..', '.kmk...kmk..', '.kmk...kmk..', '..kmk.kmk...', '...kmmmk....', '....kkk.....'],
  crampons: ['............', '............', '............', '..kkkkkkkk..', '.kmmmmmmmmk.', '.kmkkkkkkmk.', '.kmmmmmmmmk.', '.kkkkkkkkkk.', '.m.m.m.m.m..', '.m.m.m.m.m..', '............', '............'],
  piolet: ['kkkkkkkkkkk.', 'kmmmmmmmmmk.', 'km...knk....', 'k....knk....', '.....knk....', '.....knk....', '.....knk....', '.....knk....', '.....knk....', '.....knk....', '.....kmk....', '......k.....'],
  raquettes: ['....kkkk....', '...kNNNNk...', '..kNkkkkNk..', '..kNkmmkNk..', '..kNkmmkNk..', '..kNkkkkNk..', '..kNkkkkNk..', '..kNkkkkNk..', '..kNkkkkNk..', '...kNkkNk...', '....kNNk....', '.....kk.....'],
  parapluie: ['............', '.....kk.....', '...kkaakk...', '..kaaaaaak..', '.kaaaaaaaak.', 'kaaaaaaaaaak', 'kkkkkkkkkkkk', '.....km.....', '.....km.....', '.....km.....', '..k..km.....', '...kkk......'],
  // --- nature & saisons ---
  montagne: ['............', '.....kk.....', '....kxxk....', '...kxxxxk...', '...kxmxxk...', '..kmmxmmmk..', '..kmmmmmmk..', '.kmmmMmmmmk.', '.kmmMmmmmmk.', 'kmmmmmmMmmmk', 'kmMmmmmmmmmk', 'kkkkkkkkkkkk'],
  sommet: ['....kaaaa...', '....kaaaaa..', '....kaaa....', '....k.......', '....k.......', '...kxk......', '..kxxxk.....', '.kmmxmmk....', '.kmmmmmk.k..', 'kmmmmmmmkxk.', 'kmmMmmmmmmmk', 'kkkkkkkkkkkk'],
  sapin: ['.....kk.....', '....kggk....', '...kgggGk...', '...kggGgk...', '..kgggggGk..', '...kgGggk...', '..kggGgggk..', '.kgggggGggk.', 'kggGggggggGk', 'kkkkknnkkkkk', '.....nn.....', '....kkkk....'],
  soleil: ['.....ee.....', '.e...ee...e.', '..e......e..', '....kkkk....', '...keeeek...', 'ee.keeeek.ee', 'ee.keeeek.ee', '...keeeek...', '....kkkk....', '..e......e..', '.e...ee...e.', '.....ee.....'],
  lune: ['............', '....kkk.....', '...keek...x.', '..keek......', '..kek.......', '.keek.......', '.keek.......', '.keek.......', '..keek......', '..keeek.....', '...keeeekk..', '....kkkk....'],
  flocon: ['.....WW.....', '..W..WW..W..', '...W.WW.W...', '....WWWW....', '.W...WW...W.', 'WWWWWWWWWWWW', 'WWWWWWWWWWWW', '.W...WW...W.', '....WWWW....', '...W.WW.W...', '..W..WW..W..', '.....WW.....'],
  pluie: ['............', '....kkk.....', '...kxxxkk...', '.kkxxxxxxk..', 'kxxxxxxxxxk.', 'kxxxxxxxxxxk', '.kkkkkkkkkk.', '..b..b..b...', '.b..b..b....', '..b..b..b...', '.b..b..b....', '............'],
  feu: ['............', '.....a......', '....aa.a....', '...aafaa....', '...affaa....', '..aafefaa...', '..affeefa...', '..afeeefa...', '.nnafeefann.', '..nnnnnnnn..', '.nn..nn..nn.', '............'],
  lac: ['............', '............', '............', '............', '..bb....bb..', '.b..b..b..b.', 'b....bb....b', '............', '..bb....bb..', '.b..b..b..b.', 'b....bb....b', '............'],
  // --- repères (points sur la carte) ---
  goutte: ['.....kk.....', '....kwwk....', '....kwwk....', '...kwwwwk...', '..kwwwwwwk..', '.kwWwwwwwwk.', '.kwWwwwwwwk.', '.kwWwwwwwwk.', '.kwwwwwwwwk.', '..kwwwwwwk..', '...kkkkkk...', '............'],
  cabane: ['............', '.....kk.....', '....krrk....', '...krrrrk...', '..krrrrrrk..', '.krrrrrrrrk.', 'kkkkkkkkkkkk', '.kNNNNNNNNk.', '.kNWWNNddNk.', '.kNWWNNddNk.', '.kNNNNNddNk.', 'kkkkkkkkkkkk'],
  danger: ['.....kk.....', '....kook....', '....kook....', '...kokkok...', '...kokkok...', '..kookkook..', '..kookkook..', '.kooooooook.', '.koookkoook.', 'kooooooooook', 'kkkkkkkkkkkk', '............'],
  damier: ['kkkkkkkkkkkk', 'kxxddxxddxxk', 'kxxddxxddxxk', 'kddxxddxxddk', 'kddxxddxxddk', 'kxxddxxddxxk', 'kxxddxxddxxk', 'kkkkkkkkkkkk', 'k...........', 'k...........', 'k...........', 'kk..........'],
  parking: ['............', '.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbxxxxxbbk.', '.kbxxbbxxbk.', '.kbxxbbxxbk.', '.kbxxxxxbbk.', '.kbxxbbbbbk.', '.kbxxbbbbbk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', '............'],
  epingle: ['....kkkk....', '...kaAaak...', '..kaAaaaak..', '..kaaaaaak..', '..kaaaaaak..', '...kaaaak...', '....kaak....', '.....kk.....', '.....mm.....', '.....mm.....', '.....mm.....', '......m.....'],
  livre: ['............', '.kkkkkkkkk..', '.kaaaaaaak..', '.kaxxxxxak..', '.kaaaaaaak..', '.kaaaaaaak..', '.kaaaaaaak..', '.kaaaaaaak..', '.kaaaaaaak..', '.kaaaaaaakk.', '.kxxxxxxxxk.', '..kkkkkkkk..'],
  // --- interface (buttons) ---
  nord: ['.....kk.....', '....kaak....', '....kaak....', '...kaAaak...', '...kaAaak...', '..kaaAaaak..', '..kxxmxxxk..', '...kxmxxk...', '...kxmxxk...', '....kxxk....', '....kxxk....', '.....kk.....'],
  rec: ['............', '....kkkk....', '..kkaaaakk..', '..kaAAaaak..', '.kaAaaaaaak.', '.kaaaaaaaak.', '.kaaaaaaaak.', '.kaaaaaaaak.', '..kaaaaaak..', '..kkaaaakk..', '....kkkk....', '............'],
  pause: ['............', '.kkkk..kkkk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kxxk..kxxk.', '.kkkk..kkkk.', '............'],
  play: ['............', '..kk........', '..kgkk......', '..kggGkk....', '..kggggGkk..', '..kgggggggk.', '..kgggggggk.', '..kggggGkk..', '..kggGkk....', '..kgkk......', '..kk........', '............'],
  stop: ['............', '.kkkkkkkkkk.', '.kAAAAAAAAk.', '.kAaaaaaaak.', '.kAaaaaaaak.', '.kAaaaaaaak.', '.kAaaaaaaak.', '.kAaaaaaaak.', '.kAaaaaaaak.', '.kaaaaaaaak.', '.kkkkkkkkkk.', '............'],
  trace: ['............', '........kk..', '.......kaak.', '......kaak..', '.kkkkkaak...', 'kaaaaaak....', 'kakkkkk.....', 'kak.........', 'kaakkkkkkk..', '.kaaaaaaaak.', '.kkkkkkkaak.', '.......kkk..'],
  retour: ['............', '...kkkkkk...', '..kbbbbbbk..', '.kbbkkkkbbk.', '.kbk....kbk.', '.kbk....kbk.', 'kkbkk...kbk.', 'kbbbk...kbk.', '.kbk....kbk.', '..k.....kbk.', '........kbk.', '........kkk.'],
  regle: ['............', '............', '............', 'kkkkkkkkkkkk', 'kekeekeekeek', 'kekeeeeekeek', 'keeeeeeeeeek', 'keeeeeeeeeek', 'kkkkkkkkkkkk', '............', '............', '............'],
  cible: ['....kkkk....', '..kkaaaakk..', '.kaaaaaaaak.', '.kaaxxxxaak.', 'kaaxxaaxxaak', 'kaaxaxxaxaak', 'kaaxaxxaxaak', 'kaaxxaaxxaak', '.kaaxxxxaak.', '.kaaaaaaaak.', '..kkaaaakk..', '....kkkk....'],
  interdit: ['....kkkk....', '..kkaaaakk..', '.kaaaaaaaak.', '.kaaaaaaaak.', 'kaaaaaaaaaak', 'kaxxxxxxxxak', 'kaxxxxxxxxak', 'kaaaaaaaaaak', '.kaaaaaaaak.', '.kaaaaaaaak.', '..kkaaaakk..', '....kkkk....'],
  flecheBas: ['....kkkk....', '....kggk....', '....kggk....', '....kggk....', '.kkkkggkkkk.', '..kggggggk..', '...kggggk...', '....kggk....', '.....kk.....', 'kkkkkkkkkkkk', 'kmmmmmmmmmmk', 'kkkkkkkkkkkk'],
  deplacer: ['.....kk.....', '....kook....', '...kooook...', '.k..kook..k.', 'kok.kook.kok', 'kooooooooook', 'kooooooooook', 'kok.kook.kok', '.k..kook..k.', '...kooook...', '....kook....', '.....kk.....'],
  palette: ['............', '...kkkkkk...', '..kNNNNNNk..', '.kNaNNbNNNk.', 'kNNNNNNNgNk.', 'kNeNNNkkNNk.', 'kNNNNk..kNk.', 'kNNNNNkkNNk.', '.kNNNNNNNNk.', '..kkNNNNNk..', '....kkkkk...', '............'],
  valider: ['............', '..........kk', '.........kgk', '........kggk', '.......kggk.', '.k....kggk..', 'kgk..kggk...', 'kggkkggk....', '.kggggk.....', '..kggk......', '...kk.......', '............'],
  disquette: ['.kkkkkkkkkk.', '.kbmmmmmMbbk', '.kbmmmmmMbbk', '.kbbbbbbbbbk', '.kbbbbbbbbbk', '.kbxxxxxxxbk', '.kbxkkkkkxbk', '.kbxxxxxxxbk', '.kbxkkkkkxbk', '.kbxxxxxxxbk', '.kbxxxxxxxbk', '.kkkkkkkkkkk'],
  position: ['............', '.....kk.....', '.....kk.....', '...kkkkkk...', '...kxxxxk...', '.kkkxbbxkkk.', '.kkkxbbxkkk.', '...kxxxxk...', '...kkkkkk...', '.....kk.....', '.....kk.....', '............'],
  oeil: ['............', '............', '....kkkk....', '..kkxxxxkk..', '.kxxxkkxxxk.', 'kxxxkbbkxxxk', 'kxxxkbbkxxxk', '.kxxxkkxxxk.', '..kkxxxxkk..', '....kkkk....', '............', '............'],
  reglages: ['.....kk.....', '..k.kmmk.k..', '.kmkmmmmkmk.', '..kmmkkmmk..', '.kmmk..kmmk.', 'kmmk....kmmk', 'kmmk....kmmk', '.kmmk..kmmk.', '..kmmkkmmk..', '.kmkmmmmkmk.', '..k.kmmk.k..', '.....kk.....'],
  son: ['............', '.....k...k..', '....kk....k.', 'kkkkmk..k..k', 'kmmmmk...k.k', 'kmmmmk.k.k.k', 'kmmmmk.k.k.k', 'kmmmmk...k.k', 'kkkkmk..k..k', '....kk....k.', '.....k...k..', '............'],
  muet: ['............', '.....k......', '....kk......', 'kkkkmk.a...a', 'kmmmmk..a.a.', 'kmmmmk...a..', 'kmmmmk..a.a.', 'kmmmmk.a...a', 'kkkkmk......', '....kk......', '.....k......', '............'],
}

// Colour variants of existing drawings (cheap extra choice).
const recolor = (base: string, map: Record<string, string>) => BASE[base].map(r => [...r].map(c => map[c] ?? c).join(''))
export const ICONS: Record<string, string[]> = {
  ...BASE,
  tenteOrange: recolor('abri', { g: 'o' }),
  sacBleu: recolor('sac', { r: 'b', R: 'B' }),
  sacVert: recolor('sac', { r: 'g', R: 'G' }),
  veste2: recolor('veste', { r: 'b' }),
  polaire: recolor('veste', { r: 'o', m: 'O' }),
  doudoune: recolor('veste', { r: 'v', m: 'k' }),
  couchageRouge: recolor('couchage', { b: 'r', B: 'A' }),
  flecheHaut: [...BASE.flecheBas.slice(0, 9).reverse(), ...BASE.flecheBas.slice(9)].map(r => r.replace(/g/g, 'b')),
}

// Choice offered to the user, by theme.
export const ICON_GROUPS: [string, [string, string][]][] = [
  ['Abri & couchage', [['abri', 'Tente'], ['tenteOrange', 'Tente orange'], ['tarp', 'Tarp'], ['hamac', 'Hamac'], ['couchage', 'Sac de couchage'], ['couchageRouge', 'Sac de couchage rouge'], ['matelas', 'Matelas'], ['oreiller', 'Oreiller']]],
  ['Sacs', [['sac', 'Sac à dos'], ['sacBleu', 'Sac bleu'], ['sacVert', 'Sac vert'], ['sacEtanche', 'Sac étanche']]],
  ['Vêtements', [['vetement', 'T-shirt'], ['veste', 'Veste'], ['veste2', 'Veste bleue'], ['polaire', 'Polaire'], ['doudoune', 'Doudoune'], ['pantalon', 'Pantalon'], ['short', 'Short'], ['bonnet', 'Bonnet'], ['casquette', 'Casquette'], ['gants', 'Gants'], ['chaussures', 'Chaussures'], ['chaussettes', 'Chaussettes'], ['lunettes', 'Lunettes de soleil']]],
  ['Eau & cuisine', [['eau', 'Gourde'], ['filtre', 'Filtre à eau'], ['pocheEau', 'Poche à eau'], ['cuisine', 'Popote'], ['rechaud', 'Réchaud'], ['tasse', 'Tasse'], ['briquet', 'Briquet'], ['couteau', 'Couteau'], ['cuillere', 'Cuillère']]],
  ['Nourriture', [['nourriture', 'Fruit'], ['lyophilise', 'Lyophilisé'], ['barre', 'Barre'], ['pain', 'Pain'], ['fromage', 'Fromage'], ['saucisson', 'Saucisson']]],
  ['Électronique', [['elec', 'Batterie'], ['frontale', 'Frontale'], ['telephone', 'Téléphone'], ['gps', 'GPS'], ['appareilPhoto', 'Appareil photo'], ['montre', 'Montre'], ['panneauSolaire', 'Panneau solaire']]],
  ['Orientation', [['divers', 'Boussole'], ['carte', 'Carte'], ['batons', 'Bâtons'], ['jumelles', 'Jumelles'], ['panneau', 'Panneau']]],
  ['Hygiène & secours', [['soin', 'Trousse de secours'], ['pilule', 'Médicament'], ['cremeSolaire', 'Crème solaire'], ['brosseDents', 'Brosse à dents'], ['papierToilette', 'Papier toilette'], ['truelle', 'Truelle']]],
  ['Montagne & sécurité', [['corde', 'Corde'], ['mousqueton', 'Mousqueton'], ['crampons', 'Crampons'], ['piolet', 'Piolet'], ['raquettes', 'Raquettes'], ['parapluie', 'Parapluie']]],
  ['Repères', [['epingle', 'Épingle'], ['goutte', 'Goutte'], ['cabane', 'Cabane'], ['danger', 'Danger'], ['damier', 'Drapeau à damier'], ['parking', 'Parking']]],
  ['Symboles', [['cible', 'Cible'], ['trace', 'Tracé'], ['retour', 'Demi-tour'], ['position', 'Ma position'], ['nord', 'Nord'], ['regle', 'Règle'], ['oeil', 'Œil'], ['valider', 'Validé'], ['interdit', 'Interdit'], ['rec', 'Point rouge'], ['play', 'Départ'], ['pause', 'Pause'], ['stop', 'Arrêt'], ['flecheBas', 'Descente'], ['flecheHaut', 'Montée'], ['deplacer', 'Croisement'], ['palette', 'Palette'], ['disquette', 'Disquette'], ['reglages', 'Réglages'], ['son', 'Son'], ['muet', 'Muet']]],
  ['Nature & saisons', [['montagne', 'Montagne'], ['sommet', 'Sommet'], ['sapin', 'Sapin'], ['soleil', 'Soleil (été)'], ['lune', 'Lune (bivouac)'], ['flocon', 'Flocon (hiver)'], ['pluie', 'Pluie'], ['feu', 'Feu de camp'], ['lac', 'Lac'], ['livre', 'Livre']]],
]

// One SVG path per colour: compact and crisp at any size.
export function iconSvg(id: string) {
  const rows = ICONS[id] ?? ICONS.divers
  const paths: Record<string, string> = {}
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.') paths[ch] = (paths[ch] ?? '') + `M${x} ${y}h1v1h-1z`
  }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">${Object.entries(paths).map(([c, d]) => `<path fill="${PAL[c]}" d="${d}"/>`).join('')}</svg>`
}

export const PALETTE = PAL
