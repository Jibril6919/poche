// Travaille en arrière-plan : installe le compilateur, puis compile à la demande.
import { preparer, construire } from './moteur.js';

const VERSION = 'moteur-1';
// Tailles des fichiers compressés, pour la barre de progression
const TAILLES = { 'clang.wasm': 9069468, 'entetes.json': 841689, 'runtime.wasm': 852417 };
const GARDER = new URL(self.location.href).searchParams.get('garder') !== '0';

// Le compilateur compressé (11 Mo) est rangé dans le téléphone : on ne le télécharge qu'une fois.
// Avec « garder » à 0, on vide cette place et on le retélécharge à chaque ouverture.
const base = new Promise(ok => {
  try {
    const r = indexedDB.open('poche-moteur', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null);
  } catch { ok(null); }
});
const magasin = async mode => (await base)?.transaction('f', mode).objectStore('f');
const lire = async k => { try { const m = await magasin('readonly'); return m && await new Promise(ok => { const r = m.get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); } catch { return null; } };
const ranger = async (k, v) => {
  try { const m = await magasin('readwrite'); if (!m) return; m.put(v, k); const r = m.getAllKeys(); r.onsuccess = () => r.result.filter(x => !String(x).startsWith(VERSION + '/')).forEach(x => m.delete(x));
    await new Promise(ok => { m.transaction.oncomplete = m.transaction.onerror = m.transaction.onabort = ok; }); } catch { /* pas de place : tant pis */ }
};
const rangements = [];   // « Prêt ! » attend que tout soit vraiment rangé (10 s au plus), sinon fermer l'appli tout de suite ferait tout retélécharger
if (!GARDER) magasin('readwrite').then(m => m?.clear(), () => {});

const recu = {}; let prevenu = 0;
function avancer(nom, n, reseau) {
  if (!TAILLES[nom]) return;
  recu[nom] = n;
  if (performance.now() - prevenu < 80 && n) return; prevenu = performance.now();
  const total = Object.values(TAILLES).reduce((x, y) => x + y, 0);
  postMessage({ type: 'installe', part: Math.min(1, Object.values(recu).reduce((x, y) => x + y, 0) / total), reseau });
}

async function deplier(octets) {
  const u = new Uint8Array(octets);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return octets;            // déjà décompressé par le navigateur
  return new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function charge(nom) {
  const cle = VERSION + '/' + nom, garde = GARDER ? await lire(cle) : null;
  if (garde) { avancer(nom, garde.byteLength, false); return deplier(garde); }
  let essai = 0;
  for (;;) {
    try {
      const rep = await fetch(new URL('../moteur/' + nom + '.gz', import.meta.url));
      if (!rep.ok) throw new Error('HTTP ' + rep.status);
      const lecteur = rep.body.getReader(), morceaux = []; let n = 0;
      for (;;) { const { done, value } = await lecteur.read(); if (done) break; morceaux.push(value); n += value.length; avancer(nom, n, true); }
      const octets = new Uint8Array(n); let p = 0; for (const m of morceaux) { octets.set(m, p); p += m.length; }
      const clair = await deplier(octets.buffer);
      if (GARDER) rangements.push(ranger(cle, octets.buffer));
      return clair;
    } catch (e) { if (++essai >= 3) throw e; await new Promise(r => setTimeout(r, 800 * essai)); }
  }
}

let pret;
const installer = () => pret ??= preparer(charge).then(() => Promise.race([Promise.all(rangements), new Promise(r => setTimeout(r, 10000))])).then(() => postMessage({ type: 'pret' }), e => { pret = null; postMessage({ type: 'panne', message: String(e?.message || e) }); throw e; });
installer().catch(() => {});

let file = Promise.resolve();
onmessage = ({ data }) => {
  if (data.type === 'reessayer') { installer().catch(() => {}); return; }
  file = file.then(async () => {
    try {
      await installer();
      const r = await construire(data, etape => postMessage({ type: 'etape', id: data.id, ...etape }));
      postMessage({ type: 'resultat', id: data.id, ...r });
    } catch (e) { postMessage({ type: 'resultat', id: data.id, ok: false, ms: 0, journal: [], diags: [{ fichier: '', ligne: 0, col: 0, genre: 'erreur', message: 'POCHE:panne:' + (e?.message || e) }] }); }
  });
};
