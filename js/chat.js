// Le chat en pixels : il réagit à ce que fait le programme.
export const ROBES = {
  roux: ['Roux', { b: '#e8924b', r: '#c96f2f', l: '#fbdcae', o: '#6b3517', e: '#2b1409', n: '#d8697a' }],
  gris: ['Gris', { b: '#939bad', r: '#737b8f', l: '#dfe3ea', o: '#474d5e', e: '#1c1f29', n: '#d98a99' }],
  noir: ['Noir', { b: '#3d3d4c', r: '#2e2e3a', l: '#5c5c70', o: '#8587a0', e: '#ffe27a', n: '#c97a8b' }],
  blanc: ['Blanc', { b: '#f6f3ee', r: '#dcd6cc', l: '#ffffff', o: '#8f8894', e: '#3b3450', n: '#e79aa8' }],
  siamois: ['Siamois', { b: '#ecdcc2', r: '#8a6a52', l: '#f7eedd', o: '#5a4334', e: '#3f7fc4', n: '#6b4a3c' }],
};
const CORPS = [
  '..o.........o.....',
  '.oro.......oro....',
  '.orbo.....obro....',
  '.obbbooooobbbo....',
  'obbbrbbrbbrbbbo...',
  'obbbbbbbbbbbbbo...',
  'obb1bbbbbbb1bbo...',
  'obb2bbbnbbb2bbo...',
  'obbbbblllbbbbbo.oo',
  '.obbbbbbbbbbbo.obo',
  '..oobbbbbbboo..oro',
  '..obbblllbbbo.obo.',
  '.obbblllllbbboobo.',
  '.obrblllllbrbbbo..',
  '.obbblllllbbbboo..',
  '.oolloooolloooo...',
];
const L = 18, H = 17;
const YEUX = { ouvert: ['e', 'e'], ferme: ['b', 'e'], content: ['e', 'b'], choc: ['e', 'e'] };

export class Chat {
  constructor(toile) { this.t = toile; toile.width = L; toile.height = H; this.humeur = 'calme'; this.robe = 'roux'; this.image = 0; this.dessiner(); this.calme = matchMedia('(prefers-reduced-motion: reduce)').matches; this.boucle(); }
  mettre(humeur) { this.humeur = humeur; this.image = 0; this.dessiner(); clearTimeout(this.minuterie); this.boucle(); }
  boucle() {
    if (this.calme) return;
    const attente = { travaille: 170, content: 190, attend: 420, dort: 1100 }[this.humeur] || 650;
    this.minuterie = setTimeout(() => { this.image++; if (!document.hidden) this.dessiner(); this.boucle(); }, attente);
  }
  dessiner() {
    const g = this.t.getContext('2d'), c = ROBES[this.robe]?.[1] || ROBES.roux[1], i = this.image, h = this.humeur;
    g.clearRect(0, 0, L, H);
    const px = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); };
    const saut = h === 'content' && i < 12 && i % 2 ? 0 : 1;               // il sautille
    const yeux = h === 'dort' ? YEUX.ferme : h === 'content' ? YEUX.content : h === 'choc' ? YEUX.choc : i % 7 === 6 ? YEUX.ferme : YEUX.ouvert;
    const queue = h === 'travaille' || h === 'content' ? i % 2 : i % 4 === 3 ? 1 : 0;
    CORPS.forEach((ligne, y) => [...ligne].forEach((k, x) => {
      if (k === '.') return;
      let xx = x, yy = y + saut;
      if (x >= 14 && y >= 8 && y <= 10 && queue) xx = x - (y === 8 ? 1 : 0);
      if (k === '1') k = yeux[0]; else if (k === '2') k = yeux[1];
      px(xx, yy, c[k] || c.b);
    }));
    if (h === 'content') for (const x of [3, 11]) { px(x - 1, 7 + saut, c.e); px(x + 1, 7 + saut, c.e); }
    if (h === 'choc') { px(7, 8 + saut, '#3a1420'); px(7, 9 + saut, '#3a1420'); px(2, 5 + saut, c.o); px(12, 5 + saut, c.o); }
    if (h === 'travaille') { const p = i % 2; px(p ? 4 : 9, 14 + saut, c.o); px(p ? 5 : 10, 14 + saut, c.o); }
  }
}
