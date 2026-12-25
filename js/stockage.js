// Où vivent les projets :
// - avec un compte : en ligne. Le téléphone ne garde que ce qui n'est pas encore parti,
//   et l'efface dès que c'est envoyé (sauf si on choisit de tout garder pour le hors connexion).
// - sans compte : sur l'appareil, faute de mieux.
import { createClient } from '../vendor/supabase.js';

// Adresse et clé publiques : la protection est dans la base, où chaque compte ne voit que ses lignes.
const URL_BASE = 'https://scnlqkrczyyyltkpixbh.supabase.co', CLE_PUBLIQUE = 'sb_publishable_CIIJJ750c-asRqTNX_rv2A_xqssd8_t';
const TABLE = 'poche_documents', CLE = 'poche++';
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

// ---- le compte et la base en ligne ----
export class Nuage {
  // change() est appelé quand la liste d'attente bouge
  constructor(attente, change) {
    this.attente = attente || {}; this.change = change; this.compte = null; this.vus = new Map(); this.minuterie = null; this.envoi = null;
    this.sb = createClient(URL_BASE, CLE_PUBLIQUE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'poche-auth' } });
    // Hors connexion aussi, on sait qui est connecté
    try { this.poser(JSON.parse(localStorage.getItem('poche-auth'))?.user); } catch { /* personne */ }
    this.sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && this.compte && !this.sortie) { this.compte = null; this.expire?.(); } });
  }
  poser(u) { this.compte = u ? { id: u.id, email: u.email } : null; }
  async connecter(email, mdp) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password: mdp });
    if (error) throw new Error(/invalid login/i.test(error.message) ? 'Email ou mot de passe incorrect.' : /confirm/i.test(error.message) ? 'Ton email n’est pas encore confirmé : ouvre le mail reçu à l’inscription.' : /fetch|network/i.test(error.message) ? 'Pas de connexion internet.' : /rate|many/i.test(error.message) ? 'Trop d’essais. Attends une minute.' : 'Connexion impossible : ' + error.message);
    this.poser(data.user);
  }
  async deconnecter() { clearTimeout(this.minuterie); this.sortie = true; try { await this.sb.auth.signOut({ scope: 'local' }); } catch { /* la session locale est effacée quand même */ } this.compte = null; this.attente = {}; this.vus.clear(); this.sortie = false; }

  // Les documents nouveaux ou modifiés depuis la dernière fois
  async recevoir() {
    const { data, error } = await this.sb.from(TABLE).select('id, maj'); if (error) throw error;
    const voulus = data.filter(d => this.vus.get(d.id) !== Number(d.maj)).map(d => d.id), docs = [];
    for (let i = 0; i < voulus.length; i += 50) {
      const r = await this.sb.from(TABLE).select('id, donnees, maj').in('id', voulus.slice(i, i + 50)); if (r.error) throw r.error;
      docs.push(...r.data);
    }
    docs.forEach(d => this.vus.set(d.id, Number(d.maj)));
    return docs.map(d => ({ ...d.donnees, id: d.id, maj: Number(d.maj) }));
  }

  envoyer(cle, valeur) {
    if (!this.compte) return;
    this.attente[cle] = JSON.parse(JSON.stringify({ ...valeur, id: cle })); this.change();
    clearTimeout(this.minuterie); this.minuterie = setTimeout(() => this.partir(), 900);
  }
  // Un seul envoi à la fois ; ce qui change pendant l'envoi repart juste après
  partir() { return this.envoi ??= this.#partir().finally(() => { this.envoi = null; }); }
  async #partir() {
    clearTimeout(this.minuterie);
    while (this.compte && Object.keys(this.attente).length) {
      const lot = Object.entries(this.attente);
      let error; try { ({ error } = await this.sb.from(TABLE).upsert(lot.map(([cle, v]) => { const { id: _, maj, ...donnees } = v; return { user_id: this.compte.id, id: cle, donnees, maj: maj || Date.now() }; }), { onConflict: 'user_id,id' })); } catch (e) { error = e; }
      if (error) { this.minuterie = setTimeout(() => this.partir(), 15000); this.change(); return false; }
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
