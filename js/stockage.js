// Où vivent les projets :
// - avec un compte : en ligne. Le téléphone ne garde que ce qui n'est pas encore parti,
//   et l'efface dès que c'est envoyé (sauf si on choisit de tout garder pour le hors connexion).
// - sans compte : sur l'appareil, faute de mieux.
import * as F from '../vendor/firebase.js';
import { FIREBASE, EMULATEUR } from './config.js';

const CLE = 'poche++', CLE_COMPTE = 'poche++compte';
const id = () => Math.random().toString(36).slice(2, 10);

const PREMIER = `#include <iostream>
#include <string>
using namespace std;

int main() {
    string nom;
    int n;

    cout << "Ton prenom ? ";
    cin >> nom;
    cout << "Table de quel nombre ? ";
    cin >> n;

    cout << "\\nOk " << nom << ", la table de " << n << " :\\n";
    for (int i = 1; i <= 10; i++) {
        cout << n << " x " << i << " = " << n * i << endl;
    }
    return 0;
}
`;
const POINT = [
  ['main.cpp', `#include "Point.h"
#include <iostream>
using namespace std;

int main() {
    Point a(1, 2);
    Point b(4, 6);

    a.afficher();
    b.afficher();
    cout << "Distance : " << a.distance(b) << endl;
    return 0;
}
`],
  ['Point.h', `#ifndef POINT_H
#define POINT_H

class Point {
private:
    double x, y;

public:
    Point(double unX, double unY);
    void afficher() const;
    double distance(const Point& autre) const;
};

#endif
`],
  ['Point.cpp', `#include "Point.h"
#include <iostream>
#include <cmath>
using namespace std;

Point::Point(double unX, double unY) {
    x = unX;
    y = unY;
}

void Point::afficher() const {
    cout << "(" << x << ", " << y << ")" << endl;
}

double Point::distance(const Point& autre) const {
    double dx = autre.x - x;
    double dy = autre.y - y;
    return sqrt(dx * dx + dy * dy);
}
`],
  ['Makefile', `CXX = g++
CXXFLAGS = -Wall -g

prog: main.o Point.o
	$(CXX) main.o Point.o -o prog

main.o: main.cpp Point.h
	$(CXX) $(CXXFLAGS) -c main.cpp

Point.o: Point.cpp Point.h
	$(CXX) $(CXXFLAGS) -c Point.cpp

clean:
	rm -f *.o prog
`],
];
const VIDE = `#include <iostream>
using namespace std;

int main() {
    
    return 0;
}
`;

export const MODELES = {
  vide: { nom: 'Un seul fichier', detail: 'main.cpp', fichiers: [['main.cpp', VIDE]] },
  modules: { nom: 'Plusieurs fichiers', detail: 'main, Point.h, Point.cpp, Makefile', fichiers: POINT },
  saisie: { nom: 'Exemple avec cin', detail: 'le programme pose des questions', fichiers: [['main.cpp', PREMIER]] },
};
export function nouveauProjet(nom, modele) {
  const t = Date.now(), fichiers = MODELES[modele].fichiers.map(([n, texte]) => ({ nom: n, texte, t }));
  return { id: id(), nom, maj: t, make: fichiers.some(f => f.nom === 'Makefile'), actif: fichiers[0].nom, fichiers };
}

export function exemples() {
  const a = nouveauProjet('Premier code', 'saisie'), b = nouveauProjet('Module Point', 'modules');
  a.exemple = b.exemple = true; return [a, b];
}

// ---- ce qui reste sur le téléphone ----
// { style, ouvert, garder, moteur, attente: { id: document }, projets? }
export function lireLocal() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } }
export function ecrireLocal(d) { try { localStorage.setItem(CLE, JSON.stringify(d)); return true; } catch { return false; } }

// ---- le compte et la base en ligne (Firebase) ----
const ERREURS = {
  'invalid-credential': 'Email ou mot de passe incorrect.', 'wrong-password': 'Email ou mot de passe incorrect.', 'user-not-found': 'Aucun compte avec cet email.',
  'email-already-in-use': 'Un compte existe déjà avec cet email. Choisis « Se connecter ».', 'weak-password': 'Mot de passe trop court : 6 caractères au minimum.', 'invalid-email': 'Cet email n’est pas bien écrit.',
  'missing-password': 'Il manque le mot de passe.', 'network-request-failed': 'Pas de connexion internet.', 'too-many-requests': 'Trop d’essais. Attends quelques minutes.',
  'admin-restricted-operation': 'Les nouveaux comptes sont fermés pour l’instant.', 'operation-not-allowed': 'Les nouveaux comptes sont fermés pour l’instant.',
};
const enClair = e => new Error(ERREURS[String(e?.code || '').replace('auth/', '')] || 'Ça n’a pas marché : ' + (e?.message || e));
const presse = (p, ms = 15000) => Promise.race([p, new Promise((_, non) => setTimeout(non, ms, new Error('trop long')))]);

export class Nuage {
  // change() est appelé quand la liste d'attente bouge
  constructor(attente, change) {
    this.attente = attente || {}; this.change = change; this.compte = null; this.vus = new Map(); this.depuis = null; this.minuterie = null; this.envoi = null;
    // Hors connexion aussi, on sait tout de suite qui est connecté
    try { this.compte = JSON.parse(localStorage.getItem(CLE_COMPTE)); } catch { /* personne */ }
    const app = F.initializeApp(FIREBASE);
    this.auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] }); this.auth.languageCode = 'fr';
    this.db = F.getFirestore(app);
    if (EMULATEUR) { F.connectAuthEmulator(this.auth, EMULATEUR.comptes, { disableWarnings: true }); F.connectFirestoreEmulator(this.db, ...EMULATEUR.base); }
    this.pret = this.auth.authStateReady().then(() => F.onAuthStateChanged(this.auth, u => { if (!u && this.compte && !this.sortie) { this.poser(null); this.expire?.(); } }));
  }
  poser(u) { this.compte = u ? { id: u.uid, email: u.email } : null; try { if (u) localStorage.setItem(CLE_COMPTE, JSON.stringify(this.compte)); else localStorage.removeItem(CLE_COMPTE); } catch { /* rien */ } }
  async connecter(email, mdp) { try { await this.pret; this.poser((await presse(F.signInWithEmailAndPassword(this.auth, email, mdp))).user); } catch (e) { throw enClair(e); } }
  async creer(email, mdp) { try { await this.pret; this.poser((await presse(F.createUserWithEmailAndPassword(this.auth, email, mdp))).user); } catch (e) { throw enClair(e); } }
  async oubli(email) { try { await presse(F.sendPasswordResetEmail(this.auth, email)); } catch (e) { throw enClair(e); } }
  async deconnecter() { clearTimeout(this.minuterie); this.sortie = true; try { await F.signOut(this.auth); } catch { /* on sort quand même */ } this.poser(null); this.attente = {}; this.vus.clear(); this.depuis = null; this.sortie = false; }
  documents() { return F.collection(this.db, 'comptes', this.compte.id, 'documents'); }

  // Les documents nouveaux ou modifiés depuis la dernière fois
  async recevoir() {
    await this.pret; if (!this.compte) return [];
    const c = this.documents(), s = await presse(F.getDocs(this.depuis ? F.query(c, F.where('recu', '>', this.depuis)) : c)), docs = [];
    for (const d of s.docs) {
      const { maj, contenu, recu } = d.data();
      if (recu && (!this.depuis || recu.toMillis() > this.depuis.toMillis())) this.depuis = recu;
      if (this.vus.get(d.id) === maj) continue; this.vus.set(d.id, maj);
      try { docs.push({ ...JSON.parse(contenu), id: d.id, maj }); } catch { /* document abîmé : on l'ignore */ }
    }
    return docs;
  }

  envoyer(cle, valeur) {
    if (!this.compte) return;
    this.attente[cle] = JSON.parse(JSON.stringify({ ...valeur, id: cle })); this.change();
    clearTimeout(this.minuterie); this.minuterie = setTimeout(() => this.partir(), 900);
  }
  // Un seul envoi à la fois ; ce qui change pendant l'envoi repart juste après
  partir() { return this.envoi ??= this.#partir().finally(() => { this.envoi = null; }); }
  async #partir() {
    clearTimeout(this.minuterie); await this.pret;
    while (this.compte && Object.keys(this.attente).length) {
      const lot = Object.entries(this.attente).slice(0, 20);
      try {
        const b = F.writeBatch(this.db), c = this.documents();
        for (const [cle, v] of lot) { const { id: _, maj, ...reste } = v; b.set(F.doc(c, cle), { maj, contenu: JSON.stringify(reste), recu: F.serverTimestamp() }); }
        await presse(b.commit());
      } catch { this.minuterie = setTimeout(() => this.partir(), 15000); this.change(); return false; }
      for (const [cle, v] of lot) { this.vus.set(cle, v.maj); if (this.attente[cle] === v) delete this.attente[cle]; }
      this.change();
    }
    return true;
  }
  enAttente() { return Object.keys(this.attente).length; }
}

// ---- .zip (sans compression) pour récupérer un projet sur le PC ----
export function zip(fichiers) {
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = b => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const e = new TextEncoder(), sortie = [], index = []; let pos = 0;
  const bloc = (sig, champs) => { const b = [sig & 255, sig >> 8 & 255, sig >> 16 & 255, sig >>> 24]; for (const [v, n] of champs) for (let i = 0; i < n; i++) b.push(v >>> (8 * i) & 255); return new Uint8Array(b); };
  for (const f of fichiers) {
    const nom = e.encode(f.nom), d = e.encode(f.texte), c = crc(d);
    const commun = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5b99, 2], [c, 4], [d.length, 4], [d.length, 4], [nom.length, 2], [0, 2]];
    index.push(bloc(0x02014b50, [[20, 2], ...commun, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]]), nom);
    const t = bloc(0x04034b50, commun); sortie.push(t, nom, d); pos += t.length + nom.length + d.length;
  }
  const taille = index.reduce((s, x) => s + x.length, 0);
  return new Blob([...sortie, ...index, bloc(0x06054b50, [[0, 2], [0, 2], [fichiers.length, 2], [fichiers.length, 2], [taille, 4], [pos, 4], [0, 2]])], { type: 'application/zip' });
}

// ---- .zip dans l'autre sens : un TP complet devient un projet, dossiers gardés ----
const UTILE = /(^|\/)(GNU)?makefile$|\.(cpp|cc|cxx|c|h|hpp|hh|txt|md|csv|dat)$/i;
const INUTILE = /(^|\/)(__MACOSX|\.[^/]+|CMakeFiles|CMakeLists\.txt|x64|Debug|Release)(\/|$)/i;   // ce que Mac, git et Visual Studio ajoutent
const TROP = 800000;                                              // la base refuse un projet de plus de 900 000 caractères
const probleme = m => Object.assign(new Error(m), { clair: true });

async function degonfler(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
// Les vieux fichiers Windows ne sont pas en UTF-8 : sans ça, leurs accents seraient perdus
function enTexte(b) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } return t.replace(/\r\n/g, '\n'); }

// Rend { fichiers: [[nom, texte]], ignores }
export async function dezip(tampon) {
  const o = new Uint8Array(tampon), v = new DataView(tampon); let fin = o.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw probleme('Ce fichier n’est pas un .zip, ou il est abîmé.');
  const nombre = v.getUint16(fin + 10, true); let pos = v.getUint32(fin + 16, true), ignores = 0, total = 0; const lus = [];
  for (let i = 0; i < nombre; i++) {
    if (v.getUint32(pos, true) !== 0x02014b50) throw probleme('Ce .zip est abîmé.');
    const [options, methode] = [v.getUint16(pos + 8, true), v.getUint16(pos + 10, true)], [serre, taille] = [v.getUint32(pos + 20, true), v.getUint32(pos + 24, true)];
    const l = v.getUint16(pos + 28, true), local = v.getUint32(pos + 42, true);
    const nom = new TextDecoder().decode(o.subarray(pos + 46, pos + 46 + l)).replace(/\\/g, '/').replace(/^(\.?\/)+/, '');
    pos += 46 + l + v.getUint16(pos + 30, true) + v.getUint16(pos + 32, true);
    if (nom.endsWith('/') || INUTILE.test(nom)) continue;
    if (!UTILE.test(nom) || nom.split('/').includes('..')) { ignores++; continue; }
    if (options & 1) throw probleme('Ce .zip a un mot de passe. Refais-le sans mot de passe.');
    if (methode !== 0 && methode !== 8) throw probleme('Ce .zip est compressé d’une façon que je ne lis pas. Refais un .zip normal.');
    if ((total += taille) > TROP) throw probleme('Ce projet est trop gros. Enlève les gros fichiers de données du .zip.');
    const debut = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), b = o.subarray(debut, debut + serre);
    lus.push([nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w./ -]/g, '_'), enTexte(methode ? await degonfler(b) : b)]);
  }
  if (!lus.some(([n]) => /\.(cpp|cc|cxx|c|h|hpp|hh)$/i.test(n))) throw probleme('Je n’ai trouvé aucun .cpp ni .h dans ce .zip.');
  // « TP3/src/main.cpp » : si tout est dans TP3, on enlève TP3
  while (lus.every(([n]) => n.includes('/') && n.split('/')[0] === lus[0][0].split('/')[0])) for (const f of lus) f[0] = f[0].slice(f[0].indexOf('/') + 1);
  if (JSON.stringify(lus).length > TROP) throw probleme('Ce projet est trop gros. Enlève les gros fichiers de données du .zip.');
  return { fichiers: lus, ignores };
}
export function projetImporte(nom, fichiers) {
  const p = nouveauProjet(nom, 'vide'), t = p.maj, source = /\.(cpp|cc|cxx|c)$/i;
  p.fichiers = fichiers.map(([n, texte]) => ({ nom: n, texte, t })); p.make = p.fichiers.some(f => /^(GNU)?makefile$/i.test(f.nom));
  p.actif = (p.fichiers.find(f => source.test(f.nom) && /\bmain\s*\(/.test(f.texte)) || p.fichiers.find(f => source.test(f.nom)) || p.fichiers[0]).nom;
  return p;
}
