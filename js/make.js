// Un petit "make" : il lit vraiment ton Makefile et suit les mêmes règles que le vrai
// (cibles, dépendances, variables, $@ $< $^, %.o: %.cpp, seulement ce qui a changé).
const SOURCE = /\.(cpp|cc|cxx|c)$/i;

export function lireMakefile(texte, noms = []) {
  const vars = { CXX: 'g++', CC: 'gcc', RM: 'rm -f', CXXFLAGS: '', CFLAGS: '', CPPFLAGS: '', LDFLAGS: '', LDLIBS: '' };
  const regles = [], motifs = [], phony = new Set();
  let courantes = null, premiere = null;
  const brut = texte.split('\n');
  const lignes = [];
  for (let i = 0; i < brut.length; i++) {
    let l = brut[i].replace(/\r$/, ''); const n = i + 1;
    while (/\\$/.test(l) && i + 1 < brut.length) l = l.slice(0, -1) + ' ' + brut[++i].trim();
    lignes.push([l, n]);
  }
  const erreur = (ligne, message) => ({ erreur: { fichier: 'Makefile', ligne, col: 1, genre: 'erreur', message } });
  for (const [l, n] of lignes) {
    if (l.startsWith('\t')) {
      if (!l.trim()) continue;
      if (!courantes) return erreur(n, 'POCHE:make-recette-seule');
      for (const r of courantes) r.recette.push({ texte: l.slice(1), ligne: n });
      continue;
    }
    const s = l.replace(/(^|[^\\])#.*$/, '$1').trimEnd();
    if (!s.trim()) continue;
    const a = /^\s*([\w.-]+)\s*(:=|::=|\+=|\?=|=)\s*(.*)$/.exec(s);
    if (a) {
      const [, nom, op, val] = a;
      if (op === '+=') vars[nom] = ((vars[nom] || '') + ' ' + val).trim();
      else if (op === '?=') vars[nom] ||= val;
      else vars[nom] = op === '=' ? val : etendre(val, vars, {}, noms);
      courantes = null; continue;
    }
    if (/^ +\S/.test(l) && courantes) return erreur(n, 'POCHE:make-espaces');
    const i = deuxPoints(s);
    if (i < 0) return erreur(n, 'POCHE:make-separateur');
    const cibles = mots(etendre(s.slice(0, i), vars, {}, noms));
    let [deps, rec] = couperPV(s.slice(i + 1).replace(/^:/, ''));
    if (!cibles.length) return erreur(n, 'POCHE:make-separateur');
    const d = mots(etendre(deps, vars, {}, noms)).filter(x => x !== '|');
    if (cibles[0] === '.PHONY') { d.forEach(x => phony.add(x)); courantes = null; continue; }
    courantes = cibles.map(c => {
      const m = c.includes('%');
      let r = !m && regles.find(x => x.cible === c);
      if (r) r.deps.push(...d); else { r = { cible: c, deps: d, recette: [], ligne: n }; (m ? motifs : regles).push(r); }
      if (rec) r.recette.push({ texte: rec, ligne: n });
      if (!premiere && !m && !c.startsWith('.')) premiere = c;
      return r;
    });
  }
  return { vars, regles, motifs, phony, premiere };
}

const mots = s => s.trim().split(/\s+/).filter(Boolean);
function couperPV(s) { const i = s.indexOf(';'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1).trim()]; }
function deuxPoints(s) { let p = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(' || s[i] === '{') p++; else if (s[i] === ')' || s[i] === '}') p--; else if (s[i] === ':' && p <= 0) return i; } return -1; }
const motif = (m, x) => { const i = m.indexOf('%'); if (i < 0) return m === x ? '' : null; const a = m.slice(0, i), b = m.slice(i + 1); return x.length >= a.length + b.length && x.startsWith(a) && x.endsWith(b) ? x.slice(a.length, x.length - b.length) : null; };
const remplacer = (liste, de, vers) => mots(liste).map(x => { const t = motif(de, x); return t === null ? x : vers.replace('%', t); }).join(' ');
const joker = m => new RegExp('^' + m.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '$');

export function etendre(s, vars, auto, noms, prof = 0) {
  if (prof > 20) return s;
  let r = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '$') { r += s[i]; continue; }
    const c = s[++i];
    if (c === '$') { r += '$'; continue; }
    if (c === '(' || c === '{') {
      const f = c === '(' ? ')' : '}'; let p = 1, j = i + 1;
      while (j < s.length && p) { if (s[j] === c) p++; else if (s[j] === f) p--; j++; }
      const dans = s.slice(i + 1, j - 1); i = j - 1;
      const E = x => etendre(x, vars, auto, noms, prof + 1);
      const fn = /^(\w+)\s+(.*)$/s.exec(dans);
      if (fn && ['wildcard', 'patsubst', 'subst', 'notdir', 'basename', 'dir', 'addprefix', 'addsuffix', 'filter', 'filter-out', 'sort', 'strip'].includes(fn[1])) {
        const a = E(fn[2]).split(',').map(x => x.trim());
        r += { wildcard: () => mots(a[0]).flatMap(m => noms.filter(n => joker(m).test(n))).join(' '),
          patsubst: () => remplacer(a[2] || '', a[0], a[1]), subst: () => (a[2] || '').split(a[0]).join(a[1]),
          notdir: () => mots(a[0]).map(x => x.split('/').pop()).join(' '), basename: () => mots(a[0]).map(x => x.replace(/\.[^./]*$/, '')).join(' '),
          dir: () => mots(a[0]).map(x => x.includes('/') ? x.replace(/[^/]*$/, '') : './').join(' '),
          addprefix: () => mots(a[1] || '').map(x => a[0] + x).join(' '), addsuffix: () => mots(a[1] || '').map(x => x + a[0]).join(' '),
          filter: () => mots(a[1] || '').filter(x => mots(a[0]).some(m => motif(m, x) !== null)).join(' '),
          'filter-out': () => mots(a[1] || '').filter(x => !mots(a[0]).some(m => motif(m, x) !== null)).join(' '),
          sort: () => [...new Set(mots(a[0]))].sort().join(' '), strip: () => mots(a[0]).join(' ') }[fn[1]]();
        continue;
      }
      const sub = /^([\w.-]+):(.*?)=(.*)$/.exec(dans);
      if (sub) { const de = E(sub[2]), vers = E(sub[3]), v = E(vars[sub[1]] ?? ''); r += de.includes('%') ? remplacer(v, de, vers) : remplacer(v, '%' + de, '%' + vers); continue; }
      r += dans in auto ? auto[dans] : E(vars[E(dans)] ?? '');
      continue;
    }
    r += c in auto ? auto[c] : etendre(vars[c] ?? '', vars, auto, noms, prof + 1);
  }
  return r;
}

function decouper(cmd) {
  const r = []; let m; const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|([^\s"']+)/g; let fin = -1;
  while ((m = re.exec(cmd))) { const v = m[1] ?? m[2] ?? m[3]; if (m.index === fin && r.length) r[r.length - 1] += v; else r.push(v); fin = re.lastIndex; }
  return r;
}

const net = n => n.replace(/^(\.\/)+/, '');

export async function lancerMake({ fichiers, fabriques, cible }, outils) {
  const textes = outils.textes, journal = [], diags = [];
  const sources = new Map(fichiers.map(f => [f.nom, f.t || 0]));
  const mk = fichiers.find(f => /^(GNU)?makefile$/i.test(f.nom));
  const echec = d => { if (d) diags.push(d); return { ok: false, diags, journal, parMake: true }; };
  if (!mk) return echec({ fichier: '', ligne: 0, col: 0, genre: 'erreur', message: 'POCHE:make-absent' });
  const M = lireMakefile(mk.texte, [...sources.keys()]);
  if (M.erreur) return echec(M.erreur);
  const but = cible || M.premiere;
  if (!but) return echec({ fichier: mk.nom, ligne: 1, col: 1, genre: 'erreur', message: 'POCHE:make-vide' });

  const existe = n => sources.has(n) || fabriques.has(n);
  const age = n => fabriques.get(n)?.t ?? sources.get(n) ?? 0;
  let programme = null, arret = false; const etat = new Map();
  const probleme = (ligne, message, plus = {}) => { arret = true; diags.push({ fichier: mk.nom, ligne, col: 1, genre: 'erreur', message, ...plus }); };

  async function commande(texte, ligne) {
    let s = texte.trim(), muet = false;
    while (/^[@\-+]/.test(s)) { if (s[0] === '@') muet = true; s = s.slice(1).trim(); }
    if (!s) return;
    if (!muet) journal.push(s);
    for (const morceau of s.split(/&&|;/)) {
      const a = decouper(morceau.trim()); const p = a.shift(); if (!p) continue;
      if (/^(g\+\+|gcc|clang\+\+|clang|cc|c\+\+)(-\d+)?$/.test(p)) { await compilateur(a, ligne); if (arret) return; }
      else if (p === 'rm') { for (const x of a.filter(x => !x.startsWith('-'))) for (const n of [...fabriques.keys()]) if (joker(net(x)).test(n)) fabriques.delete(n); }
      else if (p === 'echo') journal.push(a.join(' '));
      else if (['mkdir', 'touch', 'cd', 'clear', 'true', 'chmod'].includes(p)) continue;
      else if (p.startsWith('./') || p === 'valgrind') journal.push('(le programme se lance tout seul à la fin)');
      else { probleme(ligne, 'POCHE:make-commande:' + p); return; }
    }
  }

  async function compilateur(a, ligne) {
    let c = false, sortie = null; const entrees = [], opts = [];
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '-c') c = true;
      else if (x === '-o') sortie = net(a[++i] || '');
      else if (x === '-I' || x === '-D') opts.push(x + (a[++i] || ''));
      else if (/^-(I|D|std=|W(?!l)|O|pedantic)/.test(x)) opts.push(x);
      else if (x === '-ansi') opts.push('-std=c++98');
      else if (x.startsWith('-')) continue;                 // -g, -lm, -L... : inutiles ici
      else entrees.push(net(x));
    }
    if (!entrees.length) return probleme(ligne, 'POCHE:make-sans-entree');
    if (sortie === '') return probleme(ligne, 'POCHE:make-sans-sortie');
    const objets = {};
    for (const e of entrees) {
      if (/\.o$/.test(e)) { const o = fabriques.get(e); if (!o) return probleme(ligne, 'POCHE:make-pas-objet:' + e); objets[e] = o.data; continue; }
      if (/\.(h|hpp)$/.test(e)) continue;
      if (!SOURCE.test(e)) return probleme(ligne, 'POCHE:make-entree:' + e);
      if (!(e in textes)) return probleme(ligne, 'POCHE:make-pas-fichier:' + e);
      const r = await outils.compiler(e, opts);
      diags.push(...r.diags); if (!r.ok) { arret = true; return; }
      const nom = c ? sortie || e.split('/').pop().replace(SOURCE, '.o') : e.replace(SOURCE, '.o');
      if (c) fabriques.set(nom, { data: r.objet, t: Date.now() }); else objets[nom] = r.objet;
    }
    if (c) return;
    const l = await outils.lier(objets);
    diags.push(...l.diags); if (!l.ok) { arret = true; return; }
    programme = sortie || 'a.out'; fabriques.set(programme, { data: l.wasm, t: Date.now(), exe: true });
  }

  async function faire(n, demandeur, ligne) {
    n = net(n);
    if (arret) return false;
    if (etat.has(n)) return etat.get(n);
    etat.set(n, false);
    let r = M.regles.find(x => net(x.cible) === n), recette = r?.recette || [], deps = [...(r?.deps || [])], tige = '', implicite = null;
    if (!recette.length && !M.phony.has(n)) {
      for (const m of M.motifs) { const t = motif(net(m.cible), n); if (t === null) continue; const dm = m.deps.map(d => d.replace('%', t)); if (dm.every(d => existe(net(d)) || M.regles.some(x => net(x.cible) === net(d)))) { implicite = { recette: m.recette, deps: dm }; tige = t; break; } }
      if (!implicite && /\.o$/.test(n)) for (const [ext, v] of [['.cpp', '$(CXX) $(CPPFLAGS) $(CXXFLAGS)'], ['.cc', '$(CXX) $(CPPFLAGS) $(CXXFLAGS)'], ['.c', '$(CC) $(CPPFLAGS) $(CFLAGS)']]) { const s = n.replace(/\.o$/, ext); if (sources.has(s)) { implicite = { recette: [{ texte: v + ' -c -o $@ $<', ligne: r?.ligne || 0 }], deps: [s] }; break; } }
    }
    if (implicite) { recette = implicite.recette; deps = [...implicite.deps, ...deps]; }
    if (!r && !implicite) { if (existe(n)) return false; probleme(ligne || 0, 'POCHE:make-pas-de-regle:' + n + ':' + (demandeur || '')); return false; }
    let aFaire = M.phony.has(n) || !existe(n), change = false;
    for (const d of deps) { if (await faire(d, n, r?.ligne)) change = true; if (arret) return false; }
    if (change || deps.some(d => age(net(d)) > age(n))) aFaire = true;
    if (!aFaire) { if (fabriques.get(n)?.exe) programme = n; return false; }
    const D = [...new Set(deps)];
    const auto = { '@': n, '<': deps[0] || '', '^': D.join(' '), '+': deps.join(' '), '?': D.join(' '), '*': tige || n.replace(/\.[^.]*$/, '') };
    for (const l of recette) { await commande(etendre(l.texte, M.vars, auto, [...sources.keys()]), l.ligne); if (arret) return false; }
    etat.set(n, true); return true;
  }

  const fait = await faire(but, null, 0);
  if (arret) return echec();
  if (!fait) journal.push(`make: « ${but} » est à jour.`);
  const exe = fabriques.get(but)?.exe ? but : programme;
  return { ok: true, parMake: true, wasm: exe ? fabriques.get(exe)?.data || null : null, diags, journal, cibles: M.regles.map(r => r.cible), but };
}
