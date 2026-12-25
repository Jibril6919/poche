// Le compilateur : clang + lld (LLVM 22) compilés en WebAssembly, qui tournent dans le téléphone.
import { runClang, commands, donnerRessources, Exit } from '../moteur/bundle.js';
import { lancerMake } from './make.js';

const DRAPEAUX = ['-Wall', '-fsanitize=null,array-bounds,integer-divide-by-zero,return,unreachable', '-fno-sanitize-recover=all',
  '-fwasm-exceptions', '-mllvm', '-wasm-use-legacy-eh=false', '-fno-caret-diagnostics', '-fno-color-diagnostics'];
const LIENS = ['runtime.wasm', '-z', 'stack-size=4194304', '--stack-first', '--strip-debug', '--gc-sections', '--wrap=__main_void', '--wrap=__assert_fail'];
const SOURCE = /\.(cpp|cc|cxx|c)$/i;
const base = n => n.split('/').pop();

let clang = null, secours = null, runtime = null, chargeur = null;

// Le compilateur est coupé en 3 : "clang.wasm" suffit presque toujours.
// S'il manque un morceau, on charge les deux fichiers de secours et on recommence.
const instancier = WebAssembly.instantiate.bind(WebAssembly);
WebAssembly.instantiate = async (m, imports) => {
  const inst = await instancier(m, imports);
  if (m === clang && secours) for (const s of secours) await instancier(s, { primaire: inst.exports });
  return inst;
};

// charge(nom) => Promise<ArrayBuffer>
export async function preparer(charge) {
  chargeur = charge;
  const [entetes, rt, c2, c3, c4, principal] = await Promise.all(
    ['entetes.json', 'runtime.wasm', 'llvm.core2.wasm', 'llvm.core3.wasm', 'llvm.core4.wasm', 'clang.wasm'].map(charge));
  runtime = new Uint8Array(rt);
  clang = await WebAssembly.compile(principal);
  const [m2, m3, m4] = await Promise.all([c2, c3, c4].map(b => WebAssembly.compile(b)));
  donnerRessources({
    modules: { 'llvm.core.wasm': clang, 'llvm.core2.wasm': m2, 'llvm.core3.wasm': m3, 'llvm.core4.wasm': m4 },
    filesystem: { usr: JSON.parse(new TextDecoder().decode(entetes)) },
  });
}

async function outil(commande, args, fichiers, auSecours) {
  let texte = ''; const d = new TextDecoder();
  const options = { stdout: null, stderr: b => { if (b) texte += d.decode(b, { stream: true }); }, fetchProgress: () => {}, decodeASCII: false };
  try {
    return { ok: true, sortie: await commande(args, fichiers, options), texte };
  } catch (e) {
    if (e instanceof Exit) return { ok: false, texte };
    if (!secours) {
      auSecours?.();
      const b = await Promise.all(['secours1.wasm', 'secours2.wasm'].map(chargeur));
      secours = await Promise.all(b.map(x => WebAssembly.compile(x)));
      return outil(commande, args, fichiers);
    }
    return { ok: false, texte: texte + '\nLe compilateur a planté : ' + e.message, plante: true };
  }
}

// #include "../inc/a.h" -> #include "inc/a.h" : le mini-disque ne connaît pas ".."
function chemins(nom, texte) {
  if (!/#\s*include\s*"[^"]*\.\.?\//.test(texte)) return texte;
  return texte.replace(/(#\s*include\s*")([^"]*\.\.?\/[^"]*)"/g, (_, a, c) => {
    const p = nom.split('/').slice(0, -1);
    for (const x of c.split('/')) { if (x === '..') p.pop(); else if (x !== '.') p.push(x); }
    return a + p.join('/') + '"';
  });
}

// { "src/a.h": "..." } -> { src: { "a.h": "..." } }
function arbre(plat) {
  const r = {};
  for (const [nom, v] of Object.entries(plat)) {
    const p = nom.split('/'); let d = r;
    for (const x of p.slice(0, -1)) d = d[x] ??= {};
    d[p.at(-1)] = v;
  }
  return r;
}
const prendre = (a, nom) => nom.split('/').reduce((d, x) => d?.[x], a);

function empreinte(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
}

export function lireDiagnostics(texte) {
  const r = [];
  for (const ligne of texte.split('\n')) {
    let m = /^(.+?):(\d+):(?:(\d+):)? (?:fatal )?(error|warning|note): (.*)$/.exec(ligne);
    if (m) {
      const [, fichier, l, c, genre, msg] = m;
      const d = { fichier: fichier.replace(/^\.\//, ''), ligne: +l, col: +(c || 1), genre: { error: 'erreur', warning: 'attention', note: 'note' }[genre], message: msg.replace(/ \[-W[^\]]*\]$/, '') };
      if (d.genre === 'note') { if (r.length) (r.at(-1).notes ??= []).push(d); } else r.push(d);
      continue;
    }
    m = /^wasm-ld: error: (?:(.+?\.o)(?:\([^)]*\))?: )?(.*)$/.exec(ligne);
    if (m) { if (!/too many errors/.test(m[2])) r.push({ fichier: '', objet: m[1] || '', ligne: 0, col: 0, genre: 'erreur', message: m[2], lien: true }); continue; }
    m = /^>>> defined in (.+)$/.exec(ligne);
    if (m && r.length) { (r.at(-1).objets ??= []).push(m[1]); continue; }
    m = /^clang(?:\+\+)?: error: (.*)$/.exec(ligne);
    if (m && !/linker command failed/.test(m[1])) r.push({ fichier: '', ligne: 0, col: 0, genre: 'erreur', message: m[1] });
  }
  // La même erreur de lien sort plusieurs fois
  const vus = new Set();
  return r.filter(d => { const k = [d.fichier, d.ligne, d.col, d.message, d.lien ? '' : d.objet].join('|'); return !vus.has(k) && vus.add(k); });
}

// Sans les commentaires ni les chaînes, y a-t-il un main ?
export const aUnMain = t => /\bmain\s*\(/.test((t || '').replace(/\/\/.*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"/g, ' '));

const memoire = new Map();   // objets déjà compilés

export async function compilerObjet(nom, textes, options, dire) {
  const std = options.find(o => o.startsWith('-std=')) || (/\.c$/i.test(nom) ? '-std=c17' : '-std=c++17');
  const args = [std, '-I.', ...options.filter(o => !o.startsWith('-std=')), ...DRAPEAUX];
  const autres = Object.entries(textes).filter(([n]) => n === nom || !SOURCE.test(n)).map(([n, t]) => n + '\0' + t).join('\0');
  const cle = empreinte(nom + '\0' + args.join(' ') + '\0' + autres);
  if (memoire.has(cle)) return memoire.get(cle);
  dire?.({ etape: 'compile', fichier: nom });
  const r = await outil(runClang, [/\.c$/i.test(nom) ? 'clang' : 'clang++', ...args, '-c', nom, '-o', 'sortie.o'], arbre(textes), () => dire?.({ etape: 'secours' }));
  const res = { ok: r.ok, objet: r.ok ? r.sortie['sortie.o'] : null, diags: lireDiagnostics(r.texte), brut: r.texte.trim() };
  if (!res.ok && !res.diags.some(d => d.genre === 'erreur')) res.diags.push({ fichier: nom, ligne: 0, col: 0, genre: 'erreur', message: r.texte.trim().split('\n').at(-1) || 'Erreur inconnue du compilateur' });
  if (memoire.size > 60) memoire.delete(memoire.keys().next().value);
  if (!r.plante) memoire.set(cle, res);
  return res;
}

export async function lier(objets, dire) {
  dire?.({ etape: 'lien' });
  const plat = { 'runtime.wasm': runtime }, noms = [];
  for (const [n, o] of Object.entries(objets)) { plat[n] = o; noms.push(n); }
  const r = await outil(commands['wasm-ld'], [...noms, ...LIENS, '-o', 'programme.wasm'], arbre(plat), () => dire?.({ etape: 'secours' }));
  return { ok: r.ok, wasm: r.ok ? r.sortie['programme.wasm'] : null, diags: lireDiagnostics(r.texte), brut: r.texte.trim() };
}

const ateliers = new Map();  // fichiers fabriqués par make, projet par projet

// fichiers : [{ nom, texte, t }]
export async function construire({ projet, fichiers, avecMake, cible }, dire) {
  const debut = performance.now();
  const textes = Object.fromEntries(fichiers.map(f => [f.nom, chemins(f.nom, f.texte)]));
  const fini = r => ({ ms: Math.round(performance.now() - debut), diags: [], journal: [], ...r });

  if (avecMake) {
    const fabriques = ateliers.get(projet) || new Map(); ateliers.set(projet, fabriques);
    const outilsMake = {
      textes, dire,
      compiler: (nom, options) => compilerObjet(nom, textes, options, dire),
      lier: objets => lier(objets, dire),
    };
    return fini(await lancerMake({ fichiers, fabriques, cible }, outilsMake));
  }

  const sources = fichiers.map(f => f.nom).filter(n => SOURCE.test(n));
  if (!sources.length) return fini({ ok: false, diags: [{ fichier: '', ligne: 0, col: 0, genre: 'erreur', message: 'POCHE:aucune-source' }] });
  const sansMain = !sources.some(n => aUnMain(textes[n]));
  // Sans Makefile, on cherche les .h dans tous les dossiers du projet (include/, src/...)
  const dossiers = [...new Set(fichiers.filter(f => /\.(h|hpp|hh)$/i.test(f.nom) && f.nom.includes('/')).map(f => '-I' + f.nom.replace(/\/[^/]*$/, '')))];
  const diags = [], objets = {}, journal = []; let ok = true;
  for (const nom of sources) {
    const r = await compilerObjet(nom, textes, dossiers, dire);
    diags.push(...r.diags); if (r.brut) journal.push(r.brut);
    if (r.ok) objets[nom.replace(SOURCE, '.o')] = r.objet; else ok = false;
  }
  if (ok && sansMain) { ok = false; diags.push({ fichier: '', ligne: 0, col: 0, genre: 'erreur', message: 'POCHE:sans-main' }); }
  if (!ok) return fini({ ok, diags, journal });
  const l = await lier(objets, dire);
  diags.push(...l.diags); if (l.brut) journal.push(l.brut);
  return fini({ ok: l.ok, wasm: l.wasm, diags, journal });
}
