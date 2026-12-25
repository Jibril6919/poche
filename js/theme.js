// Un seul choix, le fond : toutes les autres couleurs en sont calculées,
// avec un contraste vérifié pour que le code reste toujours lisible.

function versRVB(l, c, h) {                       // OKLCH -> RVB
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + .3963377774 * a + .2158037573 * b) ** 3, M = (l - .1055613458 * a - .0638541728 * b) ** 3, S = (l - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + .2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * S, -.0041960863 * L - .7034186147 * M + 1.707614701 * S];
}
const dedans = v => v.every(x => x >= -.0005 && x <= 1.0005);
function couleur(l, c, h) {
  l = Math.min(1, Math.max(0, l)); let v = versRVB(l, c, h);
  while (!dedans(v) && c > .002) { c *= .94; v = versRVB(l, c, h); }
  return v.map(x => Math.min(1, Math.max(0, x)));
}
const hexa = v => '#' + v.map(x => Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('');
const lum = v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
const contraste = (a, b) => { const x = lum(a) + .05, y = lum(b) + .05; return x > y ? x / y : y / x; };

export const FONDS = [
  { id: 'noir', nom: 'Noir', l: 0, c: 0, h: 255 },
  { id: 'nuit', nom: 'Bleu nuit', l: .2, c: .06, h: 265 },
  { id: 'ocean', nom: 'Océan', l: .23, c: .045, h: 215, a: 190 },
  { id: 'violet', nom: 'Violet', l: .21, c: .07, h: 300, a: 320 },
  { id: 'foret', nom: 'Forêt', l: .21, c: .04, h: 155, a: 140 },
  { id: 'bordeaux', nom: 'Bordeaux', l: .21, c: .065, h: 12, a: 15 },
  { id: 'ardoise', nom: 'Ardoise', l: .28, c: .012, h: 250 },
  { id: 'blanc', nom: 'Blanc', l: 1, c: 0, h: 255 },
  { id: 'ciel', nom: 'Ciel', l: .95, c: .035, h: 235, a: 250 },
  { id: 'sakura', nom: 'Sakura', l: .955, c: .03, h: 0, a: 0 },
  { id: 'menthe', nom: 'Menthe', l: .955, c: .035, h: 165, a: 165 },
];
export const ACCENTS = [255, 200, 165, 130, 85, 50, 20, 350, 310];
export const POLICES = [
  { id: 'jetbrains', nom: 'JetBrains', css: '"JetBrains Mono"' },
  { id: 'fira', nom: 'Fira', css: '"Fira Code"' },
  { id: 'plex', nom: 'Plex', css: '"IBM Plex Mono"' },
  { id: 'retro', nom: 'Rétro', css: '"VT323"', plus: 3 },
];
export const MOTIFS = [['uni', 'Uni'], ['etoiles', 'Étoiles'], ['pluie', 'Pluie'], ['petales', 'Pétales'], ['grille', 'Grille']];
export const PAR_DEFAUT = { fond: 'nuit', perso: { h: 280, c: .5, clair: false }, accent: '200', motif: 'uni', police: 'jetbrains', taille: 15, repli: true, numeros: true, chat: true, robe: 'roux' };

export function palette(style) {
  const p = style.perso || PAR_DEFAUT.perso;
  const f = style.fond === 'perso' ? { l: p.clair ? .95 : .21, c: p.c * (p.clair ? .05 : .09), h: p.h } : FONDS.find(x => x.id === style.fond) || FONDS[0];
  const sombre = f.l < .6, s = sombre ? 1 : -1, H = f.h;
  const a = style.accent === 'auto' || style.accent == null ? f.a ?? H : +style.accent;
  const fond = couleur(f.l, f.c, H);
  // Rapproche la couleur du clair (ou du foncé) jusqu'à ce qu'elle soit lisible
  const lisible = (l, c, h, mini) => { let v = couleur(l, c, h); for (let i = 0; i < 60 && contraste(v, fond) < mini; i++) { l += s * .012; v = couleur(l, c, h); } return v; };
  const code = (d, c = .13) => hexa(lisible(sombre ? .8 : .5, c, a + d, 5.2));
  const accent = lisible(sombre ? .7 : .56, .18, a, 3.6);
  const noir = [.004, .004, .006], blanc = [1, 1, 1];
  const surAccent = contraste(accent, blanc) >= 4.2 ? blanc : noir;
  const palier = d => hexa(couleur(f.l + (sombre ? d : -d * .55), f.c + (f.c ? .008 : 0), H));
  return {
    sombre, vars: {
      '--fond': hexa(fond), '--fond2': palier(f.l < .05 ? .16 : .045), '--fond3': palier(f.l < .05 ? .23 : .1), '--trait': palier(f.l < .05 ? .3 : .17),
      '--encre': hexa(couleur(sombre ? .95 : .22, .012, H)), '--encre2': hexa(lisible(sombre ? .7 : .5, .02, H, 4.8)),
      '--accent': hexa(accent), '--accent2': hexa(couleur((sombre ? .7 : .56) - .17, .14, a)), '--sur-accent': hexa(surAccent),
      '--ok': hexa(lisible(sombre ? .78 : .52, .16, 150, 4.6)), '--ko': hexa(lisible(sombre ? .7 : .54, .19, 22, 4.6)), '--attention': hexa(lisible(sombre ? .82 : .54, .14, 80, 4.6)),
      '--c-mot': code(0, .15), '--c-type': code(180), '--c-texte': code(-105), '--c-nombre': code(130), '--c-fonction': code(-50, .11), '--c-pre': code(65), '--c-note': hexa(lisible(sombre ? .6 : .55, .025, H, 4.5)),
    },
  };
}

// Petits décors en gros pixels, posés derrière le code
const rects = (l, w = 160) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${w}' shape-rendering='crispEdges'>${l}</svg>`)}")`;
export function decor(id, coul) {
  const r = (x, y, w, h, o) => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='${coul}' opacity='${o}'/>`;
  const croix = (x, y, o) => r(x, y - 2, 2, 6, o) + r(x - 2, y, 6, 2, o);
  if (id === 'etoiles') return rects([[14, 22], [58, 8], [96, 60], [142, 34], [30, 92], [74, 128], [120, 104], [150, 146], [8, 150], [108, 20]].map(([x, y], i) => r(x, y, 2, 2, i % 3 ? .2 : .32)).join('') + croix(44, 56, .24) + croix(132, 78, .2) + croix(88, 152, .2));
  if (id === 'pluie') return rects([[12, 10], [48, 44], [90, 16], [128, 60], [28, 96], [72, 112], [112, 128], [146, 100], [8, 140], [60, 74]].map(([x, y]) => r(x, y, 2, 6, .17) + r(x - 2, y + 6, 2, 6, .17)).join(''));
  if (id === 'petales') return rects([[20, 18], [84, 40], [134, 14], [48, 86], [112, 104], [16, 132], [78, 146], [146, 68]].map(([x, y], i) => i % 2 ? r(x, y, 6, 2, .22) + r(x + 2, y + 2, 6, 2, .22) : r(x, y, 2, 6, .22) + r(x + 2, y + 2, 2, 6, .22)).join(''));
  if (id === 'grille') return rects(r(0, 0, 32, 1, .13) + r(0, 0, 1, 32, .13), 32);
  return 'none';
}
