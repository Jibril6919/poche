// Petit système d'exploitation simulé pour le programme compilé.
//
// Une page web ne peut pas "mettre en pause" un programme qui attend un cin.
// L'astuce : quand il manque une saisie, on arrête le programme, on demande la
// ligne à l'utilisateur, puis on le relance depuis le début en lui redonnant
// toutes les saisies précédentes. Tout ce qui est aléatoire ou lié à l'heure est
// rejoué à l'identique, et ce qui a déjà été affiché n'est pas réaffiché.

const enc = new TextEncoder();
const dec = new TextDecoder();
export const MAX_SORTIE = 300000;

export class Session {
  constructor(module, fichiers, { ecrire, effacer }) {
    this.module = module;
    this.fichiers = fichiers;            // { nom: Uint8Array } au départ
    this.ecrire = ecrire;                // (octets, erreur) => void
    this.effacer = effacer;
    this.saisie = new Uint8Array(0);
    this.finSaisie = false;
    this.journal = [];                   // heures et hasard déjà donnés
    this.dejaEcrit = 0;                  // octets déjà affichés
  }

  ajouterLigne(texte) {
    const plus = enc.encode(texte + '\n');
    const tout = new Uint8Array(this.saisie.length + plus.length);
    tout.set(this.saisie); tout.set(plus, this.saisie.length);
    this.saisie = tout;
  }

  // Lance (ou relance) le programme. Résultat : { type: 'saisie' | 'fin' | 'erreur' | 'trop', ... }
  lancer() {
    const etat = { ecrit: 0, lu: 0, journal: 0, arret: null, memo: null };
    const disque = new Map(Object.entries(this.fichiers).map(([n, d]) => [n, { data: d.slice() }]));
    const fds = [{ t: 'in' }, { t: 'out' }, { t: 'err' }, { t: 'dir', chemin: '' }];
    let inst, mem;
    const dv = () => new DataView(mem.buffer);
    const u8 = () => new Uint8Array(mem.buffer);
    const lireTexte = p => { const m = u8(); let e = p; while (m[e]) e++; return dec.decode(m.slice(p, e)); };
    // Arrête net le programme : une erreur née dans le wasm ne peut pas être avalée par un catch(...)
    const stop = arret => { etat.arret = arret; inst.exports.poche_trap(); };
    const rejouer = f => {
      if (etat.journal < this.journal.length) return this.journal[etat.journal++];
      const v = f(); this.journal.push(v); etat.journal++; return v;
    };
    const sortir = (octets, erreur) => {
      const debut = etat.ecrit; etat.ecrit += octets.length;
      if (etat.ecrit <= this.dejaEcrit) return;
      const reste = debut >= this.dejaEcrit ? octets : octets.slice(this.dejaEcrit - debut);
      this.dejaEcrit = etat.ecrit;
      this.ecrire(reste, erreur);
      if (etat.ecrit > MAX_SORTIE) stop({ type: 'trop' });
    };
    const normal = p => {
      const r = []; for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') r.pop(); else r.push(x); } return r.join('/');
    };
    const chemin = (fd, p, n) => normal((fds[fd]?.chemin || '') + '/' + dec.decode(u8().slice(p, p + n)));
    const estDossier = c => c === '' || [...disque.keys()].some(k => k.startsWith(c + '/'));
    const statDans = (p, type, taille) => {
      const v = dv(); for (let i = 0; i < 64; i += 8) v.setBigUint64(p + i, 0n, true);
      v.setUint8(p + 16, type); v.setBigUint64(p + 24, 1n, true); v.setBigUint64(p + 32, BigInt(taille), true);
    };
    const iovs = (p, n) => { const v = dv(), r = []; for (let i = 0; i < n; i++) r.push([v.getUint32(p + 8 * i, true), v.getUint32(p + 8 * i + 4, true)]); return r; };

    const w = {
      args_sizes_get: (a, b) => { dv().setUint32(a, 1, true); dv().setUint32(b, 10, true); return 0; },
      args_get: (a, b) => { dv().setUint32(a, b, true); u8().set(enc.encode('programme\0'), b); return 0; },
      environ_sizes_get: (a, b) => { dv().setUint32(a, 0, true); dv().setUint32(b, 0, true); return 0; },
      environ_get: () => 0,
      clock_res_get: (_, p) => { dv().setBigUint64(p, 1000000n, true); return 0; },
      clock_time_get: (id, _, p) => {
        const t = rejouer(() => id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.round(performance.now() * 1e6)));
        dv().setBigUint64(p, t, true); return 0;
      },
      random_get: (p, n) => { u8().set(rejouer(() => crypto.getRandomValues(new Uint8Array(n))), p); return 0; },
      sched_yield: () => 0,
      proc_exit: code => stop({ type: 'fin', code }),
      poll_oneoff: (entree, sortie, n, nb) => {      // sleep()
        const v = dv(); let attente = 0;
        for (let i = 0; i < n; i++) if (v.getUint8(entree + 48 * i + 8) === 0) attente = Math.max(attente, Number(v.getBigUint64(entree + 48 * i + 24, true)) / 1e6);
        rejouer(() => { const fin = performance.now() + Math.min(attente, 10000); this.vider?.(); while (performance.now() < fin); return 0; });
        for (let i = 0; i < n; i++) { v.setBigUint64(sortie + 32 * i, v.getBigUint64(entree + 48 * i, true), true); v.setUint16(sortie + 32 * i + 8, 0, true); v.setUint8(sortie + 32 * i + 10, v.getUint8(entree + 48 * i + 8)); }
        v.setUint32(nb, n, true); return 0;
      },
      fd_prestat_get: (fd, p) => { if (fd !== 3) return 8; dv().setUint32(p, 0, true); dv().setUint32(p + 4, 1, true); return 0; },
      fd_prestat_dir_name: (fd, p) => { if (fd !== 3) return 8; u8()[p] = 46; return 0; },
      fd_fdstat_get: (fd, p) => {
        const f = fds[fd]; if (!f) return 8; const v = dv();
        v.setUint8(p, f.t === 'dir' ? 3 : f.t === 'file' ? 4 : 2); v.setUint16(p + 2, f.ajout ? 1 : 0, true);
        v.setBigUint64(p + 8, f.t === 'file' || f.t === 'dir' ? 0x1fffffffn : 0x1fffffdbn, true); v.setBigUint64(p + 16, 0x1fffffffn, true); return 0;
      },
      fd_fdstat_set_flags: (fd, fl) => { if (!fds[fd]) return 8; fds[fd].ajout = !!(fl & 1); return 0; },
      fd_filestat_get: (fd, p) => { const f = fds[fd]; if (!f) return 8; statDans(p, f.t === 'dir' ? 3 : f.t === 'file' ? 4 : 2, f.f?.data.length || 0); return 0; },
      fd_close: fd => { if (!fds[fd]) return 8; if (fd > 3) fds[fd] = null; return 0; },
      fd_seek: (fd, off, d, p) => {
        const f = fds[fd]; if (!f) return 8; if (f.t !== 'file') return 70;
        const base = d === 0 ? 0 : d === 1 ? f.pos : f.f.data.length; const n = base + Number(off); if (n < 0) return 28;
        f.pos = n; dv().setBigUint64(p, BigInt(n), true); return 0;
      },
      fd_tell: (fd, p) => { const f = fds[fd]; if (!f || f.t !== 'file') return 8; dv().setBigUint64(p, BigInt(f.pos), true); return 0; },
      fd_write: (fd, p, n, nb) => {
        const f = fds[fd]; if (!f) return 8; let total = 0;
        for (const [a, l] of iovs(p, n)) {
          if (!l) continue; const b = u8().slice(a, a + l); total += l;
          if (f.t === 'out' || f.t === 'err') sortir(b, f.t === 'err');
          else if (f.t === 'file') {
            if (f.ajout) f.pos = f.f.data.length;
            const fin = f.pos + l; if (fin > f.f.data.length) { const g = new Uint8Array(fin); g.set(f.f.data); f.f.data = g; }
            f.f.data.set(b, f.pos); f.pos = fin; f.f.modifie = true;
          } else return 8;
        }
        dv().setUint32(nb, total, true); return 0;
      },
      fd_read: (fd, p, n, nb) => {
        const f = fds[fd]; if (!f) return 8; let total = 0;
        for (const [a, l] of iovs(p, n)) {
          if (!l) continue; let src, pos;
          if (f.t === 'in') {
            if (etat.lu >= this.saisie.length) {
              if (total) break;
              if (this.finSaisie) break;
              stop({ type: 'saisie' });
            }
            src = this.saisie; pos = etat.lu;
            let fin = src.indexOf(10, pos); fin = fin < 0 ? src.length : fin + 1;   // une ligne à la fois, comme un vrai terminal
            const k = Math.min(l, fin - pos); u8().set(src.subarray(pos, pos + k), a); etat.lu += k; total += k; break;
          }
          if (f.t !== 'file') return 8;
          const k = Math.max(0, Math.min(l, f.f.data.length - f.pos)); u8().set(f.f.data.subarray(f.pos, f.pos + k), a); f.pos += k; total += k; if (k < l) break;
        }
        dv().setUint32(nb, total, true); return 0;
      },
      path_open: (fd, _, p, n, oflags, _d, _h, fdflags, res) => {
        const c = chemin(fd, p, n); let f = disque.get(c);
        if (!f && estDossier(c)) { fds.push({ t: 'dir', chemin: c }); dv().setUint32(res, fds.length - 1, true); return 0; }
        if (oflags & 2) return 54;
        if (!f) { if (!(oflags & 1)) return 44; f = { data: new Uint8Array(0), modifie: true }; disque.set(c, f); }
        else if (oflags & 4) return 20;
        if (oflags & 8) { f.data = new Uint8Array(0); f.modifie = true; }
        fds.push({ t: 'file', f, pos: 0, ajout: !!(fdflags & 1) }); dv().setUint32(res, fds.length - 1, true); return 0;
      },
      path_filestat_get: (fd, _, p, n, res) => { const c = chemin(fd, p, n), f = disque.get(c); if (f) statDans(res, 4, f.data.length); else if (estDossier(c)) statDans(res, 3, 0); else return 44; return 0; },
      path_unlink_file: (fd, p, n) => disque.delete(chemin(fd, p, n)) ? 0 : 44,
      path_rename: (fd, p, n, fd2, p2, n2) => { const a = chemin(fd, p, n), f = disque.get(a); if (!f) return 44; disque.delete(a); f.modifie = true; disque.set(chemin(fd2, p2, n2), f); return 0; },
      path_create_directory: () => 0,
      path_remove_directory: () => 0,
    };
    const poche = {
      fault: (genre, fichier, ligne, col, detail, valeur) => { etat.arret = { type: 'erreur', genre, fichier: lireTexte(fichier), ligne, col, detail: lireTexte(detail), valeur }; },
      clear: () => { if (etat.ecrit >= this.dejaEcrit) this.effacer(); },
      memo: (blocs, octets, melanges) => { etat.memo = { blocs, octets, melanges }; },
    };
    // Une fonction système absente répond simplement "pas disponible"
    const imports = { wasi_snapshot_preview1: {}, poche };
    for (const i of WebAssembly.Module.imports(this.module)) if (i.module === 'wasi_snapshot_preview1') imports.wasi_snapshot_preview1[i.name] = w[i.name] || (() => 52);

    let resultat;
    try {
      inst = new WebAssembly.Instance(this.module, imports); mem = inst.exports.memory;
      inst.exports._start();
      resultat = { type: 'fin', code: 0 };
    } catch (e) {
      if (etat.arret) resultat = etat.arret;
      else {
        const pile = String(e?.stack || ''), noms = [...pile.matchAll(/(?:a\.wasm\.|wasm-function\[)([^\](]+?\([^)]*\)|[A-Za-z_][\w:~]*)/g)].map(m => m[1]).filter(n => !/^(_start|__|abort|std::)/.test(n));
        resultat = { type: 'erreur', genre: /call stack|stack/i.test(e?.message || '') && !/unreachable/.test(e.message) ? 'pile' : 'memoire', message: String(e?.message || e), fonction: noms[0] || '' };
      }
    }
    if (resultat.type !== 'saisie') {
      resultat.memo = etat.memo;
      resultat.fichiers = {};
      for (const [n, f] of disque) if (f.modifie) resultat.fichiers[n] = dec.decode(f.data);
    }
    return resultat;
  }
}
