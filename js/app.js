import { Editeur } from './editeur.js';
import { Chat, ROBES } from './chat.js';
import { FONDS, ACCENTS, POLICES, MOTIFS, PAR_DEFAUT, palette, decor } from './theme.js';
import { lireLocal, ecrireLocal, nouveauProjet, exemples, MODELES, Nuage, zip, dezip, projetImporte } from './stockage.js';
import { expliquer, expliquerPlantage, estInterne } from './erreurs.js';

const $ = s => document.querySelector(s);
const el = (nom, props = {}, ...enfants) => { const e = document.createElement(nom); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...enfants.filter(x => x != null)); return e; };
const icone = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + n); s.setAttribute('viewBox', '0 0 24 24'); s.append(u); return s; };
const racine = document.documentElement, corps = document.body;
const pluriel = (n, s) => `${n} ${s}${n > 1 ? 's' : ''}`;

/* ---------- Données ---------- */
const L = lireLocal();
const D = { projets: Array.isArray(L.projets) ? L.projets : [], ouvert: L.ouvert, style: { ...PAR_DEFAUT, ...(L.style || {}) }, garder: !!L.garder, moteur: L.moteur !== false, plein: !!L.plein };
// En attendant les projets en ligne : un projet vide, qui n'est jamais enregistré
const ATTENTE = { id: '_', nom: 'Poche++', maj: 0, actif: 'main.cpp', fichiers: [{ nom: 'main.cpp', texte: '', t: 0 }] };
let P = ATTENTE;
const nuage = new Nuage(L.attente, () => { sauver(); $('#pastille').hidden = !nuage.enAttente(); });
nuage.expire = () => { sauver(); dire('Tu as été déconnecté. Touche ici pour te reconnecter.', 'choc', feuilleCompte); };
let sauve;
const sauver = () => { clearTimeout(sauve); sauve = setTimeout(sauverVite, 250); };
function sauverVite() {
  clearTimeout(sauve); if (P !== ATTENTE) D.ouvert = P.id;
  const local = { style: D.style, ouvert: D.ouvert, garder: D.garder, moteur: D.moteur, plein: D.plein, compte: nuage.compte?.id || L.compte, attente: nuage.attente };
  if (!nuage.compte || D.garder) local.projets = D.projets;       // sinon, les projets sont en ligne et pas ici
  if (!ecrireLocal(local)) dire('Attention, je n’arrive pas à enregistrer sur cet appareil.', 'choc');
}
addEventListener('pagehide', () => { sauverVite(); nuage.partir(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { sauverVite(); nuage.partir(); } else if (nuage.compte) recuperer(); });
addEventListener('online', () => { if (nuage.compte) recuperer(); });
function modifie(p = P) { if (p === ATTENTE) return; p.maj = Date.now(); delete p.exemple; nuage.envoyer(p.id, p); sauver(); }
const fichier = (n = P.actif) => P.fichiers.find(f => f.nom === n);
const estMake = n => /^(GNU)?makefile$/i.test(n);

/* ---------- Chat ---------- */
const chat = new Chat($('#chat')); let sieste;
// En plein écran et en paysage, le bas de l'écran est caché : le message passe quelques secondes par-dessus
let annonce; const annoncer = () => { if (corps.classList.contains('console')) return; corps.classList.add('annonce'); clearTimeout(annonce); annonce = setTimeout(() => corps.classList.remove('annonce'), 5000); };
function dire(texte, humeur = 'calme', action = null) {
  const b = $('#bulle'); b.textContent = texte; b.onclick = action; if (humeur) annoncer(); if (humeur) chat.mettre(humeur);
  clearTimeout(sieste); if (humeur !== 'dort' && humeur !== 'travaille' && humeur !== 'attend') sieste = setTimeout(() => chat.mettre('dort'), 45000);
}
$('#chat').onclick = () => { if (enCours) return; chat.mettre('content'); setTimeout(() => chat.mettre('calme'), 2200); };

/* ---------- Éditeur et onglets ---------- */
let fautes = new Map();       // nom de fichier -> diagnostics
const ed = new Editeur({
  parent: $('#editeur'),
  change(texte) { const f = fichier(); if (!f || f.texte === texte) return; f.texte = texte; f.t = Date.now(); modifie(); if (chat.humeur === 'dort' || chat.humeur === 'choc') chat.mettre('calme'); },
  autresTextes: () => P.fichiers.filter(f => f.nom !== P.actif && !estMake(f.nom)).map(f => f.texte),
  curseur: () => { const [a, r] = ed.profondeur(); $('#b-annuler').disabled = !a; $('#b-refaire').disabled = !r; },
  focus: () => majClavier(),
  touche: () => { if (tactile) centrerBientot(corps.classList.contains('code') ? 260 : 700); },
});
const cle = n => P.id + '/' + n;

function ouvrirFichier(nom) {
  if (!fichier(nom)) nom = P.fichiers[0]?.nom;
  P.actif = nom; ed.ouvrir(cle(nom), nom, fichier(nom).texte);
  dessinerOnglets(); marquer(); sauver();
  const [a, r] = ed.profondeur(); $('#b-annuler').disabled = !a; $('#b-refaire').disabled = !r;
}
function dessinerOnglets() {
  $('#nom-projet').textContent = P.nom;
  $('#onglets').replaceChildren(...P.fichiers.map(f => {
    const b = el('button', { type: 'button', role: 'tab' }, f.nom); b.setAttribute('aria-selected', f.nom === P.actif);
    if (fautes.get(f.nom)?.some(d => d.genre === 'erreur')) b.classList.add('faute');
    if (f.nom === P.actif) b.append(icone('bas'));
    b.onclick = () => f.nom === P.actif ? feuilleFichier(f) : ouvrirFichier(f.nom);
    return b;
  }), (() => { const b = el('button', { type: 'button', className: 'ajout' }, icone('plus')); b.setAttribute('aria-label', 'Ajouter un fichier'); b.onclick = () => feuilleNouveau(); return b; })());
  $('#onglets [aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function marquer() { ed.signaler(fautes.get(P.actif) || []); }
function ouvrirProjet(p) { arreter(); P = p; fautes = new Map(); viderConsole(); fermerConsole(); etatConsole('Console'); ouvrirFichier(P.actif); if (pretACompiler) dire(`${P.nom} est ouvert.`); }

$('#b-annuler').onclick = () => ed.annuler();
$('#b-refaire').onclick = () => ed.refaire();

/* ---------- Clavier du téléphone ---------- */
const tactile = matchMedia('(pointer: coarse)').matches;
let hautMax = innerHeight, largeurMax = innerWidth, avantH = 0;
const grand = matchMedia('(min-width: 900px) and (min-height: 501px)');
// Un seul centrage à la fois, une fois que le clavier a fini de bouger. Si tu fais défiler toi-même, on te laisse faire.
let centrage; const centrerBientot = ms => { clearTimeout(centrage); centrage = setTimeout(() => ed.centrer(), ms); };
$('#editeur').addEventListener('touchmove', () => clearTimeout(centrage), { passive: true });
function majClavier() {
  const a = document.activeElement, code = !!a?.closest?.('.cm-content'), champ = a?.id === 'champ', vv = window.visualViewport;
  if (innerWidth !== largeurMax || (!code && !champ && !a?.matches?.('input'))) { hautMax = innerHeight; largeurMax = innerWidth; }   // téléphone tourné, ou clavier fermé
  let h = innerHeight, ouvert = false;
  if (tactile && (code || champ)) {
    if (vv && innerHeight - vv.height > 120) { h = vv.height; ouvert = true; }                   // la page connaît la place du clavier
    else if (hautMax - innerHeight > 120) ouvert = true;                                          // Android : la page a déjà rétréci
  }
  const large = grand.matches, paysage = !large && innerWidth > 520 && innerWidth > hautMax;
  corps.classList.toggle('paysage', paysage); corps.classList.toggle('compact', !large && (paysage || D.plein));
  corps.classList.toggle('clavier', ouvert && !large); corps.classList.toggle('code', ouvert && code); corps.classList.toggle('champ', ouvert && champ);
  racine.style.setProperty('--h', Math.max(120, Math.round(h)) + 'px');
  // L'iPhone fait défiler la page sous le clavier : on suit la partie visible
  racine.style.setProperty('--haut', ouvert && vv ? Math.round(vv.offsetTop) + 'px' : '0px');
  racine.style.setProperty('--clavier', tactile && vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px' : '0px');
  racine.style.setProperty('--vue', vv ? Math.round(vv.offsetTop) + 'px' : '0px');
  ed.mesurer(); if (champ) basConsole();
  const forme = [Math.round(h), innerWidth, ouvert && code].join(); if (forme !== avantH) { avantH = forme; if (code && tactile) centrerBientot(140); }
}
addEventListener('resize', majClavier); window.visualViewport?.addEventListener('resize', majClavier); window.visualViewport?.addEventListener('scroll', majClavier);
document.addEventListener('focusin', () => setTimeout(majClavier, 0)); document.addEventListener('focusout', () => setTimeout(majClavier, 60));

/* ---------- Plein écran ---------- */
function pleinEcran(oui) {
  D.plein = oui; const b = $('#b-plein'); b.setAttribute('aria-pressed', oui); b.setAttribute('aria-label', oui ? 'Quitter le plein écran' : 'Plein écran'); b.replaceChildren(icone(oui ? 'reduire' : 'plein'));
  majClavier(); sauver();
}
corps.classList.toggle('sans-plein', !racine.requestFullscreen);   // à l'horizontale, le bouton ne servirait à rien sur iPhone
$('#b-plein').onclick = () => {
  const oui = !D.plein; pleinEcran(oui);
  // Android cache aussi ses propres barres ; l'iPhone ne le permet pas, sauf avec l'appli sur l'écran d'accueil
  try { if (oui) racine.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); } catch { /* pas possible ici */ }
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && D.plein) pleinEcran(false); });
$('#b-lancer').onclick = () => lancer();

// Écarter deux doigts sur le code change la taille du texte, au lieu de zoomer toute la page
let pince = null; const ecartDoigts = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
$('#editeur').addEventListener('touchstart', e => { if (e.touches.length === 2) { clearTimeout(centrage); pince = { d: ecartDoigts(e), taille: D.style.taille }; } }, { passive: true });
$('#editeur').addEventListener('touchmove', e => {
  if (!pince || e.touches.length !== 2) return; e.preventDefault();
  const n = Math.max(11, Math.min(24, Math.round(pince.taille * ecartDoigts(e) / pince.d))); if (n !== D.style.taille) { regler({ taille: n }); ed.mesurer(); }
}, { passive: false });
for (const x of ['touchend', 'touchcancel']) $('#editeur').addEventListener(x, () => { pince = null; });
$('#editeur').addEventListener('gesturestart', e => e.preventDefault());

const SYMBOLES = [';', '{}', '()', '<', '>', '"', '=', '&', '*', '[]', '->', '::', '#', '+', '-', '!', '|', '/', '%', "'", ',', '.', ':', '_', '\\', '?', '~'];
const BLOCS = [
  ['main', 'int main() {\n\t${}\n\treturn 0;\n}'], ['cout', 'cout << ${x} << endl;${}'], ['cin', 'cin >> ${x};${}'],
  ['for', 'for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n\t${}\n}'], ['if', 'if (${condition}) {\n\t${}\n}'], ['else', 'else {\n\t${}\n}'], ['while', 'while (${condition}) {\n\t${}\n}'],
  ['fonction', '${void} ${nom}(${}) {\n\t\n}'], ['classe', 'class ${Nom} {\nprivate:\n\t${}\n\npublic:\n\t${Nom}();\n\t~${Nom}();\n};'], ['struct', 'struct ${Nom} {\n\t${}\n};'],
  ['#ifndef', null], ['#include', '#include <${iostream}>\n${}'], ['.h perso', '#include "${fichier}.h"\n${}'], ['new[]', '${int}* ${t} = new ${int}[${n}];${}'], ['delete[]', 'delete[] ${t};${}'], ['switch', 'switch (${x}) {\n\tcase ${1}:\n\t\t${}\n\t\tbreak;\n\tdefault:\n\t\tbreak;\n}'],
];
let modeBlocs = false;
const garder = b => { b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('mousedown', e => e.preventDefault()); return b; };   // le clavier reste ouvert
function dessinerTouches() {
  $('#t-mode').textContent = modeBlocs ? 'Signes' : 'Blocs'; $('#t-mode').setAttribute('aria-pressed', modeBlocs);
  $('#t-liste').replaceChildren(...(modeBlocs ? BLOCS.map(([n, m]) => {
    const b = garder(el('button', { type: 'button', className: 'touche bloc' }, n));
    b.onclick = () => { if (m) return ed.bloc(m); const g = P.actif.split('/').pop().toUpperCase().replace(/\W/g, '_'); ed.bloc(`#ifndef ${g}\n#define ${g}\n\n\${}\n\n#endif\n`); }; return b;
  }) : SYMBOLES.map(s => {
    const b = garder(el('button', { type: 'button', className: 'touche' }, s)); b.onclick = () => ed.symbole(s); return b;
  })));
  $('#t-liste').scrollLeft = 0;
}
document.querySelectorAll('#t-bas button').forEach(b => { garder(b); if (b.dataset.va) b.onclick = () => ed.bouger(b.dataset.va); });
$('#t-tab').onclick = () => { ed.tab(); ed.vue.focus(); };
$('#t-mode').onclick = () => { modeBlocs = !modeBlocs; dessinerTouches(); };
$('#t-cacher').onclick = () => ed.quitter();
$('#t-lancer').onclick = () => lancer();

/* ---------- Console ---------- */
const ecran = $('#ecran');
const basConsole = () => { ecran.scrollTop = ecran.scrollHeight; };
const etatConsole = t => { $('#c-etat').textContent = t; };
const ouvrirConsole = () => { corps.classList.add('console'); setTimeout(() => { ed.mesurer(); basConsole(); }, 240); };
const fermerConsole = () => { corps.classList.remove('console'); setTimeout(() => ed.mesurer(), 240); };
let noeud = null;
function viderConsole() { ecran.replaceChildren(); noeud = null; $('#saisie').hidden = true; $('#c-cible').hidden = true; }
function ecrire(texte, classe = '') { if (noeud?.className !== classe || !noeud.isConnected || noeud !== ecran.lastChild) { noeud = el('span', { className: classe }); ecran.append(noeud); } noeud.append(texte); basConsole(); }
const systeme = (texte, classe = 'sys') => { ecran.append(el('span', { className: classe }, texte)); basConsole(); };
$('#c-fermer').onclick = fermerConsole; $('#c-relancer').onclick = () => lancer();

/* ---------- Compilateur ---------- */
const ouvrier = new Worker(new URL('./ouvrier-compile.js' + (D.moteur ? '' : '?garder=0'), import.meta.url), { type: 'module' });
let pretACompiler = false, demande = 0, enCours = null, envoi = null;   // enCours : 'compile' | 'tourne'
ouvrier.onerror = e => panne(e.message || 'le compilateur ne démarre pas');
function panne(message) {
  dire('Je n’arrive pas à installer le compilateur. Touche ici pour réessayer.', 'choc', () => { ouvrier.postMessage({ type: 'reessayer' }); dire('Je réessaie…', 'travaille'); });
  if (envoi) { envoi = null; fin(); systeme('Le compilateur ne s’est pas installé : ' + message); }
}
ouvrier.onmessage = ({ data: m }) => {
  if (m.type === 'installe') {
    if (pretACompiler) return;
    const b = $('#bulle'), pc = Math.round(m.part * 100); b.onclick = null; annoncer();
    b.replaceChildren(m.reseau ? `J’installe le compilateur, une seule fois : ${pc} %` : 'Je me réveille…', el('span', { className: 'jauge' }, el('i', { style: `width:${pc}%` })));
    if (chat.humeur !== 'travaille') chat.mettre('travaille');
  } else if (m.type === 'pret') { pretACompiler = true; if (!enCours) dire('Prêt ! Écris ton code, puis appuie sur Lancer.'); }
  else if (m.type === 'panne') panne(m.message);
  else if (m.type === 'etape' && m.id === demande) {
    const t = { compile: `Je compile ${m.fichier}…`, lien: 'J’assemble le programme…', secours: 'Il me manque un outil, je le télécharge…' }[m.etape]; etatConsole(t); dire(t, null);
  } else if (m.type === 'resultat' && m.id === demande) { envoi = null; compile(m); }
};

function lancer(cible) {
  if (P === ATTENTE) return;
  if (enCours) return arreter(true);
  ed.quitter(); sauverVite(); viderConsole(); ouvrirConsole();
  enCours = 'compile'; envoi = { avecMake: !!P.make, id: ++demande, projet: P.id, cible: typeof cible === 'string' ? cible : undefined, fichiers: P.fichiers.map(f => ({ nom: f.nom, texte: f.texte, t: f.t })) };
  boutonLancer(); etatConsole(pretACompiler ? 'Je compile…' : 'J’attends le compilateur…'); chat.mettre('travaille');
  ouvrier.postMessage({ type: 'construire', ...envoi });
}
$('#lancer').onclick = () => lancer();
function boutonLancer() { const b = $('#lancer'); b.classList.toggle('stop', !!enCours); b.firstChild.textContent = enCours ? 'Arrêter' : 'Lancer'; for (const x of ['#t-lancer', '#b-lancer']) { $(x).textContent = enCours ? '■' : '▶'; $(x).setAttribute('aria-label', enCours ? 'Arrêter' : 'Lancer'); } }
function fin() { enCours = null; clearTimeout(alerte); boutonLancer(); $('#saisie').hidden = true; if (document.activeElement?.id === 'champ') document.activeElement.blur(); }
function arreter(parMoi) {
  if (!enCours) return; const tournait = enCours === 'tourne'; demande++; envoi = null;
  if (coureur) { coureur.terminate(); coureur = null; }
  fin(); if (parMoi) { systeme('Arrêté.', 'fin'); etatConsole('Arrêté'); dire(tournait ? 'Programme arrêté.' : 'J’arrête là.'); }
}

function trier(diags) {
  // Une erreur au fond d'une bibliothèque : on remonte à la ligne de l'utilisateur
  return diags.map(d => {
    if (d.fichier.startsWith('/usr/')) { const n = d.notes?.find(x => !x.fichier.startsWith('/usr/')); if (n) d = { ...d, fichier: n.fichier, ligne: n.ligne, col: n.col, biblio: true }; }
    let x = expliquer(d);
    if (d.biblio) { const t = /invalid operands to binary expression \('(?:const )?(.*?)' and/.exec(d.message)?.[1]; x = t ? `Cette ligne a besoin de comparer ou d’afficher des « ${t} », mais ${t} n’a pas l’opérateur qu’il faut (souvent operator< pour trier).` : 'Cette ligne utilise mal un outil de la bibliothèque : vérifie le type des paramètres.'; }
    return { ...d, explication: x };
  });
}
function carte(d) {
  const grave = d.genre === 'erreur', c = el(d.ligne ? 'button' : 'div', { className: 'carte' + (grave ? '' : ' attention') });
  if (d.fichier) c.append(el('span', { className: 'ou' }, d.ligne ? `${d.fichier}, ligne ${d.ligne}` : d.fichier)); else c.append(el('strong', {}, d.lien ? 'Erreur d’assemblage' : grave ? 'Erreur' : 'Attention'));
  c.append(el('div', {}, d.explication || d.message));
  if (d.explication && !estInterne(d)) c.append(el('small', {}, d.message));
  if (d.ligne) c.onclick = () => aller(d.fichier, d.ligne, d.col);
  return c;
}
function aller(nom, ligne, col) { if (!fichier(nom)) return; if (P.actif !== nom) ouvrirFichier(nom); if (!grand.matches && !corps.classList.contains('paysage')) fermerConsole(); setTimeout(() => ed.aller(ligne, col), 250); }

function compile(m) {
  const diags = trier(m.diags), erreurs = diags.filter(d => d.genre === 'erreur'), avis = diags.filter(d => d.genre !== 'erreur');
  fautes = new Map(); for (const d of diags) if (d.fichier) fautes.set(d.fichier, [...(fautes.get(d.fichier) || []), d]);
  dessinerOnglets(); marquer();
  if (m.parMake) { for (const l of m.journal) systeme((l.startsWith('make:') || l.startsWith('(') ? '' : '$ ') + l, 'cmd'); if (m.cibles?.includes('clean')) { const b = $('#c-cible'); b.hidden = false; b.textContent = 'make clean'; b.onclick = () => lancer('clean'); } }
  if (!m.ok) {
    fin(); etatConsole(erreurs.length ? pluriel(erreurs.length, 'erreur') : 'Ça ne compile pas');
    ecran.append(...erreurs.map(carte), ...avis.map(carte)); ecran.scrollTop = 0;
    const d = erreurs[0];
    if (d?.ligne && d.fichier === P.actif) ed.aller(d.ligne, d.col);
    dire(d?.ligne ? `${pluriel(erreurs.length, 'erreur')}. Touche ici pour voir la ligne ${d.ligne}.` : 'Le programme ne s’assemble pas. Regarde la console.', 'choc', d?.ligne ? () => aller(d.fichier, d.ligne, d.col) : ouvrirConsole);
    return;
  }
  if (avis.length) ecran.append(...avis.map(carte));
  if (!m.wasm) { fin(); etatConsole('Terminé'); dire('C’est fait.', 'content'); return; }
  executer(m.wasm);
}

/* ---------- Exécution ---------- */
let coureur = null, alerte, duree = 0;
function surveiller() { clearTimeout(alerte); alerte = setTimeout(() => { if (enCours === 'tourne') { dire('Il tourne toujours. Boucle infinie ? Appuie sur Arrêter.', null); etatConsole('Il tourne depuis un moment…'); } }, 6000); }
function executer(wasm) {
  enCours = 'tourne'; duree = 0; boutonLancer(); etatConsole('En cours'); dire('Ça compile ! Je lance.', 'travaille'); surveiller();
  coureur = new Worker(new URL('./ouvrier-lance.js', import.meta.url), { type: 'module' });
  coureur.onmessage = ({ data: m }) => {
    if (m.type === 'sortie') ecrire(m.texte, m.erreur ? 'err' : ''); else if (m.type === 'effacer') { ecran.replaceChildren(); noeud = null; } else if (m.type === 'etat') etatProgramme(m);
  };
  coureur.onerror = e => { terminer(); systeme('Le programme n’a pas pu démarrer : ' + (e.message || 'erreur inconnue')); dire('Le programme n’a pas démarré.', 'choc'); };
  coureur.postMessage({ type: 'lance', wasm, fichiers: P.fichiers.map(f => ({ nom: f.nom, texte: f.texte })) });
}
function terminer() { coureur?.terminate(); coureur = null; fin(); }
function etatProgramme(m) {
  clearTimeout(alerte);
  if (m.etat === 'saisie') {
    $('#saisie').hidden = false; etatConsole('À toi d’écrire'); dire('Le programme attend ta réponse.', 'attend', () => $('#champ').focus()); basConsole();
    if (!tactile) $('#champ').focus(); return;
  }
  terminer(); garderFichiers(m.fichiers);
  if (m.etat === 'fin') {
    const bien = m.code === 0, l = el('span', { className: 'fin' + (bien ? '' : ' ko') }); l.append(el('b', {}, 'Terminé'), bien ? ' sans erreur' : ` avec le code ${m.code}`); ecran.append(l);
    const { blocs = 0, octets = 0, melanges = 0 } = m.memo || {};
    if (blocs > 0) ecran.append(el('div', { className: 'carte attention' }, el('strong', {}, 'Fuite de mémoire'), `${pluriel(blocs, 'bloc')} (${pluriel(octets, 'octet')}) créé${blocs > 1 ? 's' : ''} avec new, jamais libéré${blocs > 1 ? 's' : ''}. Il manque un delete, ou un delete[] pour un tableau.`));
    if (melanges > 0) ecran.append(el('div', { className: 'carte attention' }, el('strong', {}, 'delete et delete[] mélangés'), 'Ce qui est créé avec new[] se libère avec delete[], et ce qui est créé avec new avec delete.'));
    etatConsole('Terminé'); dire(blocs > 0 ? 'Ça marche, mais il reste de la mémoire à libérer.' : bien ? 'Ça marche !' : `Fini, avec le code ${m.code}.`, 'content');
  } else if (m.etat === 'trop') {
    ecran.append(el('div', { className: 'carte' }, el('strong', {}, 'Boucle infinie ?'), 'Le programme écrit sans s’arrêter, alors je l’ai coupé. Vérifie la condition de ta boucle.')); etatConsole('Coupé'); dire('Il écrivait sans s’arrêter, je l’ai coupé.', 'choc');
  } else {
    const x = expliquerPlantage(m), c = el(m.ligne ? 'button' : 'div', { className: 'carte' });
    if (m.fichier && m.ligne) c.append(el('span', { className: 'ou' }, `${m.fichier}, ligne ${m.ligne}`));
    c.append(el('strong', {}, x.titre), x.texte); if (m.ligne) c.onclick = () => aller(m.fichier, m.ligne, m.col); ecran.append(c);
    if (m.ligne && fichier(m.fichier)) { fautes.set(m.fichier, [...(fautes.get(m.fichier) || []), { fichier: m.fichier, ligne: m.ligne, col: m.col || 1, genre: 'erreur', message: x.titre + '. ' + x.texte }]); dessinerOnglets(); marquer(); if (m.fichier === P.actif) ed.aller(m.ligne, m.col); }
    etatConsole('Planté'); dire(m.ligne ? `Aïe, planté ligne ${m.ligne}. Touche ici pour la voir.` : `Aïe : ${x.titre.toLowerCase()}.`, 'choc', m.ligne ? () => aller(m.fichier, m.ligne, m.col) : ouvrirConsole);
  }
  basConsole();
}
// Les fichiers écrits par le programme (ofstream) rejoignent le projet
function garderFichiers(nouveaux = {}) {
  let n = 0;
  for (const [nom, texte] of Object.entries(nouveaux)) { const f = fichier(nom); if (f?.texte === texte) continue; if (f) { f.texte = texte; f.t = Date.now(); } else P.fichiers.push({ nom, texte, t: Date.now() }); systeme(`Fichier écrit : ${nom}`); n++; }
  if (n) { modifie(); if (nouveaux[P.actif] !== undefined) ouvrirFichier(P.actif); else dessinerOnglets(); }
}
$('#saisie').onsubmit = e => {
  e.preventDefault(); if (!coureur) return; const c = $('#champ'), v = c.value; c.value = '';
  ecrire(v + '\n', 'frappe'); $('#saisie').hidden = false; etatConsole('En cours'); surveiller(); coureur.postMessage({ type: 'ligne', texte: v }); c.focus();
};
$('#b-fin').onclick = () => { if (coureur) { systeme('Fin de la saisie.'); surveiller(); coureur.postMessage({ type: 'finSaisie' }); } };

/* ---------- Feuilles ---------- */
const feuille = $('#feuille');
function montrer(titre, contenu, legere) { ed.quitter(); feuille.querySelector('h2').textContent = titre; const c = feuille.querySelector('.corps'); c.replaceChildren(...contenu); c.scrollTop = 0; corps.classList.add('feuille'); corps.classList.toggle('legere', !!legere); }
const cacher = () => { document.activeElement?.blur?.(); corps.classList.remove('feuille', 'legere'); };
feuille.querySelector('.tete button').onclick = cacher; $('#voile').onclick = cacher;
addEventListener('keydown', e => { if (e.key === 'Escape') cacher(); if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); lancer(); } });
const option = (titre, detail, action, plus = '') => { const b = el('button', { type: 'button', className: 'option ' + plus }, titre, detail ? el('small', {}, detail) : null); b.onclick = action; return b; };
const groupe = (...x) => el('div', { className: 'options' }, ...x);

$('#b-projets').onclick = feuilleProjets;
function feuilleProjets() {
  const lignes = [...D.projets].sort((a, b) => (b.id === P.id) - (a.id === P.id) || b.maj - a.maj).map(p => {
    const l = el('div', { className: 'ligne' + (p.id === P.id ? ' actif' : '') }), b = el('button', { type: 'button' }, p.nom, el('small', {}, p.fichiers.map(f => f.nom).join(', '))), k = el('button', { type: 'button', className: 'rond' }, icone('points'));
    k.setAttribute('aria-label', 'Options de ' + p.nom); b.onclick = () => { cacher(); if (p !== P) ouvrirProjet(p); }; k.onclick = () => feuilleProjet(p); l.append(b, k); return l;
  });
  const n = el('button', { type: 'button', className: 'grand' }, 'Nouveau projet'); n.onclick = feuilleNouveauProjet;
  const compte = nuage.compte ? option('Mon compte', nuage.compte.email, feuilleCompte) : option('Mettre mes projets en ligne', 'avec un compte Poche++, pour les retrouver partout sans rien garder sur le téléphone', feuilleCompte);
  const reste = nuage.enAttente();
  const z = option('Importer un .zip', 'un TP complet, avec ses dossiers, dans un nouveau projet', () => $('#importer-zip').click());
  montrer('Mes projets', [...lignes, n, z, el('div', { style: 'height:14px' }), compte, el('p', { className: 'pied' }, !nuage.compte ? 'Sans compte, tes projets restent seulement sur cet appareil.' : reste ? `Il reste ${pluriel(reste, 'modification')} à envoyer, dès qu’il y a internet.` : 'Tout est enregistré en ligne.')]);
}
function feuilleNouveauProjet() {
  let modele = 'vide'; const nom = el('input', { className: 'zone', placeholder: 'Nom du projet', maxLength: 40, id: 'z-projet' }); nom.setAttribute('aria-label', 'Nom du projet');
  const g = groupe(...Object.entries(MODELES).map(([k, m]) => { const b = option(m.nom, m.detail, () => { modele = k; [...g.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); b.setAttribute('aria-pressed', k === modele); return b; }));
  const ok = el('button', { type: 'button', className: 'grand' }, 'Créer'); const creer = () => { const p = nouveauProjet(nom.value.trim() || 'Projet ' + (D.projets.length + 1), modele); D.projets.push(p); modifie(p); cacher(); ouvrirProjet(p); };
  ok.onclick = creer; nom.onkeydown = e => { if (e.key === 'Enter') creer(); }; montrer('Nouveau projet', [nom, g, ok]);
}
function feuilleProjet(p) {
  const nom = el('input', { className: 'zone', value: p.nom, maxLength: 40, id: 'z-nom' }); nom.setAttribute('aria-label', 'Nom du projet'); nom.onchange = () => { p.nom = nom.value.trim() || p.nom; modifie(p); dessinerOnglets(); };
  const sup = option('Supprimer le projet', '', () => { if (!sup.dataset.sur) { sup.dataset.sur = 1; sup.firstChild.textContent = 'Toucher encore pour supprimer pour de bon'; return; }
    D.projets = D.projets.filter(x => x !== p); nuage.envoyer(p.id, { supprime: true, maj: Date.now() }); if (!D.projets.length) D.projets.push(nouveauProjet('Projet 1', 'vide')); if (P === p) ouvrirProjet(D.projets[0]); sauver(); feuilleProjets(); }, 'danger');
  const mk = p.fichiers.some(f => estMake(f.nom)) ? interrupteur('Compiler avec le Makefile', !!p.make, v => { p.make = v; modifie(p); }) : null;
  montrer(p.nom, [nom, mk, groupe(option('Dupliquer', 'garder une copie avant d’essayer autre chose', () => { const c = { ...JSON.parse(JSON.stringify(p)), id: nouveauProjet('', 'vide').id, nom: p.nom + ' (copie)' }; D.projets.push(c); modifie(c); feuilleProjets(); }),
    option('Récupérer en .zip', 'pour l’ouvrir sur ton PC', async ev => { const b = ev.currentTarget.lastChild; const blob = zip(p.fichiers), n = p.nom.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'projet'; try { const f = new File([blob], n + '.zip', { type: 'application/zip' }); if (tactile && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const a = el('a', { href: URL.createObjectURL(blob), download: n + '.zip' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } b.textContent = 'C’est envoyé.'; } catch (e) { if (e?.name !== 'AbortError') b.textContent = 'Ça n’a pas marché. Utilise « Copier le contenu » sur chaque fichier.'; } }), sup)].filter(Boolean));
}
function feuilleCompte() {
  if (nuage.compte) {
    const sortir = option('Se déconnecter', 'tes projets restent en ligne', async () => {
      sortir.lastChild.textContent = 'J’envoie ce qui reste…'; await nuage.partir();
      if (nuage.enAttente()) { sortir.lastChild.textContent = 'Il reste des modifications pas encore envoyées. Réessaie avec internet.'; return; }
      await nuage.deconnecter(); D.projets = exemples(); cacher(); ouvrirProjet(D.projets[0]); sauverVite(); dire('Tu es déconnecté.');
    });
    return montrer('Mon compte', [el('p', { className: 'compte' }, nuage.compte.email), el('h3', {}, 'Place sur le téléphone'),
      interrupteur('Garder mes projets hors connexion', D.garder, v => { D.garder = v; sauverVite(); }), el('p', { className: 'aide' }, 'Éteint : ils sont seulement en ligne. Allumé : une copie de quelques Ko, pratique dans le tram.'),
      interrupteur('Garder le compilateur (11 Mo)', D.moteur, v => { D.moteur = v; sauverVite(); }), el('p', { className: 'aide' }, 'Éteint : 11 Mo à retélécharger à chaque ouverture. Compte au prochain démarrage.'),
      el('div', { style: 'height:14px' }), sortir]);
  }
  let nouveau = !L.compte;                          // premier passage : on crée le compte
  const email = el('input', { className: 'zone', type: 'email', placeholder: 'Email', id: 'c-email', name: 'email', autocomplete: 'username', required: true }), mdp = el('input', { className: 'zone', type: 'password', placeholder: 'Mot de passe', id: 'c-mdp', name: 'password', required: true, minLength: 6 });
  email.setAttribute('aria-label', 'Email'); mdp.setAttribute('aria-label', 'Mot de passe'); email.setAttribute('autocapitalize', 'off');
  const aide = el('p', { className: 'aide' }), avis = el('p', { className: 'avis', role: 'alert' }), ok = el('button', { type: 'submit', className: 'grand' }), f = el('form', {}, email, mdp, avis, ok);
  const autre = option('', '', () => { nouveau = !nouveau; avis.textContent = ''; dessiner(); });
  const oubli = option('Mot de passe oublié', 'je reçois un email pour en choisir un autre', async () => { avis.textContent = ''; if (!email.value.trim()) { avis.textContent = 'Écris d’abord ton email.'; return; } try { await nuage.oubli(email.value.trim()); oubli.lastChild.textContent = 'Email envoyé. Regarde aussi dans les indésirables.'; } catch (x) { avis.textContent = x.message; } });
  function dessiner() {
    feuille.querySelector('h2').textContent = nouveau ? 'Créer mon compte' : 'Se connecter'; ok.textContent = nouveau ? 'Créer mon compte' : 'Se connecter'; mdp.placeholder = nouveau ? 'Mot de passe (6 caractères ou plus)' : 'Mot de passe'; mdp.autocomplete = nouveau ? 'new-password' : 'current-password';
    aide.textContent = nouveau ? 'Un compte juste pour Poche++. Tes projets seront en ligne, et tu les retrouveras sur tous tes appareils.' : 'Tes projets sont en ligne : connecte-toi pour les retrouver.';
    autre.replaceChildren(nouveau ? 'J’ai déjà un compte' : 'Créer un compte'); oubli.hidden = nouveau;
  }
  f.onsubmit = async e => {
    e.preventDefault(); ok.disabled = true; ok.textContent = 'Un instant…'; avis.textContent = '';
    try { await (nouveau ? nuage.creer(email.value.trim(), mdp.value) : nuage.connecter(email.value.trim(), mdp.value)); mdp.value = ''; cacher(); await arrivee(); }
    catch (x) { avis.textContent = x.message; } finally { ok.disabled = false; ok.textContent = nouveau ? 'Créer mon compte' : 'Se connecter'; }
  };
  montrer('Compte', [aide, f, autre, oubli, option('Continuer sans compte', 'tes projets resteront sur cet appareil', cacher)]); dessiner();
}
function nomValide(n, sauf) { n = n.trim().replace(/\\/g, '/').replace(/^\.?\//, ''); if (!n) return [null, 'Il faut un nom.']; if (!/^[\w./ -]+$/.test(n) || n.includes('..')) return [null, 'Utilise des lettres sans accent, des chiffres, _ ou -.']; if (P.fichiers.some(f => f.nom.toLowerCase() === n.toLowerCase() && f.nom !== sauf)) return [null, `${n} existe déjà.`]; return [n, '']; }
function ajouterFichier(nom, texte) { P.fichiers.push({ nom, texte, t: Date.now() }); if (estMake(nom)) P.make = true; }
function feuilleNouveau() {
  let genre = 'module'; const nom = el('input', { className: 'zone', placeholder: 'Nom, sans l’extension', maxLength: 60, id: 'z-fichier', autocapitalize: 'off', spellcheck: false }), avis = el('p', { className: 'avis' }); nom.setAttribute('aria-label', 'Nom du fichier'); nom.setAttribute('autocorrect', 'off');
  const G = { module: ['Module : .h + .cpp', 'les deux d’un coup, avec le #ifndef et le #include'], cpp: ['.cpp seul', 'du code'], h: ['.h seul', 'des déclarations'], make: ['Makefile', 'rempli avec les fichiers du projet'], txt: ['.txt', 'des données à lire avec ifstream'] };
  const g = groupe(...Object.entries(G).filter(([k]) => k !== 'make' || !P.fichiers.some(f => estMake(f.nom))).map(([k, [t, d]]) => { const b = option(t, d, () => { genre = k; nom.hidden = k === 'make'; avis.textContent = ''; [...g.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); b.setAttribute('aria-pressed', k === genre); return b; }));
  const creer = () => {
    if (genre === 'make') { ajouterFichier('Makefile', makefileDuProjet()); modifie(); cacher(); return ouvrirFichier('Makefile'); }
    const brut = nom.value.replace(/\.(cpp|h|hpp|txt)$/i, ''), aFaire = genre === 'module' ? ['h', 'cpp'] : [genre], noms = [];
    for (const x of aFaire) { const [n, e] = nomValide(brut ? brut + '.' + x : ''); if (!n) { avis.textContent = e; return; } noms.push(n); }
    const court = noms[0].split('/').pop().replace(/\.\w+$/, ''), garde = court.toUpperCase().replace(/\W/g, '_') + '_H';
    for (const n of noms) ajouterFichier(n, n.endsWith('.h') ? `#ifndef ${garde}\n#define ${garde}\n\n\n\n#endif\n` : n.endsWith('.cpp') ? (genre === 'module' ? `#include "${court}.h"\n#include <iostream>\nusing namespace std;\n\n` : '#include <iostream>\nusing namespace std;\n\n') : '');
    modifie(); cacher(); ouvrirFichier(noms[0]);
  };
  const ok = el('button', { type: 'button', className: 'grand' }, 'Ajouter'); ok.onclick = creer; nom.onkeydown = e => { if (e.key === 'Enter') creer(); };
  montrer('Ajouter un fichier', [nom, avis, g, ok, option('Importer des fichiers', 'depuis ton téléphone ou ton PC', () => $('#importer').click())]);
}
function makefileDuProjet() {
  const cpp = P.fichiers.map(f => f.nom).filter(n => /\.cpp$/i.test(n)), o = cpp.map(n => n.replace(/\.cpp$/i, '.o'));
  const deps = n => [...fichier(n).texte.matchAll(/#\s*include\s*"([^"]+)"/g)].map(m => m[1]).filter(h => fichier(h));
  return `CXX = g++\nCXXFLAGS = -Wall -g\n\nprog: ${o.join(' ')}\n\t$(CXX) ${o.join(' ')} -o prog\n\n${cpp.map((n, i) => `${o[i]}: ${[n, ...deps(n)].join(' ')}\n\t$(CXX) $(CXXFLAGS) -c ${n} -o ${o[i]}\n`).join('\n')}\nclean:\n\trm -f *.o prog\n`;
}
async function importerZip(f) {
  try {
    const { fichiers, ignores } = await dezip(await f.arrayBuffer()), p = projetImporte(f.name.replace(/\.zip$/i, '').slice(0, 40) || 'Projet importé', fichiers);
    D.projets.push(p); modifie(p); cacher(); ouvrirProjet(p);
    dire(`${pluriel(fichiers.length, 'fichier')} dans ${p.nom}.${ignores ? ` ${pluriel(ignores, 'autre')} laissé${ignores > 1 ? 's' : ''} de côté (images, .exe…).` : ''}`, 'content');
  } catch (e) { cacher(); dire(e?.clair ? e.message : 'Je n’arrive pas à lire ce .zip. Il est peut-être abîmé.', 'choc'); }
}
$('#importer-zip').onchange = async e => { const f = e.target.files[0]; if (f) await importerZip(f); e.target.value = ''; };
$('#importer').onchange = async e => { let dernier; for (const f of e.target.files) { if (/\.zip$/i.test(f.name)) { await importerZip(f); continue; } const n = f.name.replace(/[^\w.-]/g, '_'), texte = (await f.text()).replace(/\r\n/g, '\n'), x = fichier(n); if (x) { x.texte = texte; x.t = Date.now(); ed.oublier(cle(n)); } else ajouterFichier(n, texte); dernier = n; } e.target.value = ''; if (dernier) { modifie(); cacher(); ouvrirFichier(dernier); } };
function feuilleFichier(f) {
  const nom = el('input', { className: 'zone', value: f.nom, id: 'z-renommer', autocapitalize: 'off', spellcheck: false }), avis = el('p', { className: 'avis' }); nom.setAttribute('aria-label', 'Nom du fichier');
  nom.onchange = () => { const [n, e] = nomValide(nom.value, f.nom); if (!n) { avis.textContent = e; return; } if (n === f.nom) return; ed.oublier(cle(f.nom)); f.nom = n; P.actif = n; avis.textContent = ''; modifie(); ouvrirFichier(n); };
  const copier = option('Copier le contenu', '', async () => { try { await navigator.clipboard.writeText(f.texte); copier.firstChild.textContent = 'Copié !'; } catch { copier.firstChild.textContent = 'La copie est bloquée ici.'; } });
  const sup = option('Supprimer le fichier', '', () => { if (P.fichiers.length === 1) { avis.textContent = 'C’est le seul fichier du projet.'; return; } if (!sup.dataset.sur) { sup.dataset.sur = 1; sup.firstChild.textContent = 'Toucher encore pour supprimer pour de bon'; return; } P.fichiers = P.fichiers.filter(x => x !== f); if (estMake(f.nom)) P.make = false; ed.oublier(cle(f.nom)); modifie(); cacher(); ouvrirFichier(P.fichiers[0].nom); }, 'danger');
  montrer(f.nom, [nom, avis, groupe(copier, sup)]);
}
function interrupteur(texte, valeur, change) { const b = el('button', { type: 'button', className: 'reglage', role: 'switch' }, texte, el('span', { className: 'inter' })); b.setAttribute('aria-checked', valeur); b.onclick = () => { valeur = !valeur; b.setAttribute('aria-checked', valeur); change(valeur); }; return b; }

/* ---------- Style ---------- */
function appliquerStyle() {
  const S = D.style, { sombre, vars } = palette(S), pol = POLICES.find(p => p.id === S.police) || POLICES[0], taille = S.taille + (pol.plus || 0);
  for (const [k, v] of Object.entries(vars)) racine.style.setProperty(k, v);
  racine.style.colorScheme = sombre ? 'dark' : 'light';
  racine.style.setProperty('--police', pol.css + ', ui-monospace, Menlo, monospace'); racine.style.setProperty('--taille', taille + 'px'); racine.style.setProperty('--interligne', Math.round(S.taille * 1.55) + 'px');
  $('#decor').style.backgroundImage = decor(S.motif, vars['--c-mot']); $('#chat').hidden = !S.chat; chat.robe = S.robe; chat.dessiner();
  ed.affichage(S); ed.mesurer();
}
function regler(change) { Object.assign(D.style, change); D.style.maj = Date.now(); appliquerStyle(); nuage.envoyer('style', D.style); sauver(); }
$('#b-style').onclick = feuilleStyle;
function feuilleStyle() {
  const S = D.style, choix = (liste, attr, valeur, change) => liste.forEach(b => { b.setAttribute('aria-pressed', b.dataset[attr] === String(valeur())); b.onclick = () => { change(b.dataset[attr]); liste.forEach(x => x.setAttribute('aria-pressed', x.dataset[attr] === String(valeur()))); }; });
  const apercu = f => { const v = palette({ ...S, accent: 'auto', fond: f.id, perso: S.perso }).vars, s = el('span', { style: `background:${v['--fond']}` }); for (const l of [['mot', 34, 'type', 26], ['fonction', 24, 'texte', 44], ['nombre', 18, 'note', 34]]) s.append(el('i', {}, el('b', { style: `width:${l[1]}%;background:${v['--c-' + l[0]]}` }), el('b', { style: `width:${l[3]}%;background:${v['--c-' + l[2]]}` }))); return s; };
  const fonds = [...FONDS, { id: 'perso', nom: 'Le mien' }].map(f => { const b = el('button', { type: 'button', className: 'fond' }, apercu(f), f.nom); b.dataset.fond = f.id; return b; });
  const perso = el('div', { hidden: S.fond !== 'perso' }), maj = c => { regler({ perso: { ...S.perso, ...c } }); fonds.at(-1).firstChild.replaceWith(apercu({ id: 'perso' })); };
  const teinte = el('input', { type: 'range', min: 0, max: 359, value: S.perso.h, className: 'teinte-r', id: 'r-teinte' }), force = el('input', { type: 'range', min: 0, max: 100, value: S.perso.c * 100, id: 'r-force' }); teinte.setAttribute('aria-label', 'Couleur du fond'); force.setAttribute('aria-label', 'Intensité');
  teinte.oninput = () => maj({ h: +teinte.value }); force.oninput = () => maj({ c: force.value / 100 });
  perso.append(el('h3', {}, 'Ma couleur'), teinte, el('h3', {}, 'Intensité'), force, interrupteur('Fond clair', S.perso.clair, v => maj({ clair: v })));
  choix(fonds, 'fond', () => S.fond, v => { regler({ fond: v }); perso.hidden = v !== 'perso'; });
  const motifs = MOTIFS.map(([id, n]) => { const b = el('button', { type: 'button', className: 'puce' }, n); b.dataset.m = id; return b; }); choix(motifs, 'm', () => S.motif, v => regler({ motif: v }));
  const accents = [['auto', 'Auto'], ...ACCENTS.map(h => [String(h), ''])].map(([id, n]) => { const b = el('button', { type: 'button', className: n ? 'puce' : 'teinte' }, n); if (!n) { b.style.background = palette({ ...S, fond: 'noir', accent: id }).vars['--accent']; b.setAttribute('aria-label', 'Couleur ' + id); } b.dataset.a = id; return b; }); choix(accents, 'a', () => S.accent, v => regler({ accent: v }));
  const polices = POLICES.map(p => { const b = el('button', { type: 'button', className: 'puce', style: `font-family:${p.css},monospace${p.plus ? ';font-size:19px' : ''}` }, p.nom); b.dataset.p = p.id; return b; }); choix(polices, 'p', () => S.police, v => regler({ police: v }));
  const n = el('output', {}, String(S.taille)), pas = d => { const b = el('button', { type: 'button', className: 'touche' }, d > 0 ? '+' : '−'); b.setAttribute('aria-label', d > 0 ? 'Agrandir' : 'Réduire'); b.onclick = () => { regler({ taille: Math.max(11, Math.min(24, S.taille + d)) }); n.textContent = S.taille; }; return b; };
  const robes = Object.entries(ROBES).map(([id, [nom, c]]) => { const b = el('button', { type: 'button', className: 'teinte', style: `background:linear-gradient(135deg,${c.b} 60%,${c.o} 60%)` }); b.setAttribute('aria-label', 'Chat ' + nom); b.dataset.r = id; return b; }); choix(robes, 'r', () => S.robe, v => { regler({ robe: v }); chat.mettre('content'); setTimeout(() => chat.mettre('calme'), 1800); });
  const blocRobes = el('div', { className: 'teintes', hidden: !S.chat }, ...robes);
  const defaut = option('Remettre comme au début', '', () => { regler({ ...PAR_DEFAUT }); feuilleStyle(); });
  montrer('Mon style', [el('h3', {}, 'Fond'), el('div', { className: 'fonds' }, ...fonds), perso, el('h3', {}, 'Décor'), el('div', { className: 'puces' }, ...motifs), el('h3', {}, 'Couleur des boutons'), el('div', { className: 'teintes' }, ...accents), el('h3', {}, 'Écriture du code'), el('div', { className: 'puces' }, ...polices),
    el('div', { className: 'reglage' }, 'Taille', el('span', { className: 'pas' }, pas(-1), n, pas(1))), interrupteur('Numéros de ligne', S.numeros, v => regler({ numeros: v })), interrupteur('Couper les lignes trop longues', S.repli, v => regler({ repli: v })),
    interrupteur('Le chat', S.chat, v => { regler({ chat: v }); blocRobes.hidden = !v; }), blocRobes, el('h3', {}, ' '), defaut], true);
}

/* ---------- Projets en ligne ---------- */
const lePlusRecent = () => D.projets.find(p => p.id === D.ouvert) || [...D.projets].sort((a, b) => b.maj - a.maj)[0];
let recup = null;
// Va chercher ce qui a changé en ligne. Vrai si la base a répondu.
function recuperer() { return recup ??= nuage.recevoir().then(docs => { integrer(docs); nuage.partir(); return true; }, () => false).finally(() => { recup = null; }); }
function integrer(docs) {
  for (const d of docs) {
    const enAttente = nuage.attente[d.id];
    if (enAttente) { if (enAttente.maj >= d.maj) continue; delete nuage.attente[d.id]; }     // le plus récent gagne
    if (d.id === 'style') { if (d.maj > (D.style.maj || 0)) { const { id: _, ...st } = d; D.style = { ...PAR_DEFAUT, ...st }; appliquerStyle(); } continue; }
    const ici = D.projets.find(p => p.id === d.id);
    if (d.supprime) { if (ici) D.projets = D.projets.filter(p => p !== ici); continue; }
    if (!Array.isArray(d.fichiers) || !d.fichiers.length) continue;
    if (!ici) D.projets.push(d);
    else if (d.maj > ici.maj) { Object.assign(ici, d); if (P === ici) { ici.fichiers.forEach(f => ed.oublier(cle(f.nom))); ouvrirFichier(P.actif); } }
  }
  if (D.projets.some(p => !p.exemple)) D.projets = D.projets.filter(p => !p.exemple);           // les exemples laissent la place
  if (!D.projets.length) D.projets = exemples();
  if (!D.projets.includes(P)) ouvrirProjet(lePlusRecent());
  $('#pastille').hidden = !nuage.enAttente(); sauver();
}
// Juste après la connexion : ce qui a été écrit sans compte part en ligne
async function arrivee() {
  if (L.compte && L.compte !== nuage.compte.id) nuage.attente = {};
  L.compte = nuage.compte.id;
  for (const p of D.projets) if (!p.exemple) nuage.envoyer(p.id, p);
  if (D.style.maj) nuage.envoyer('style', D.style);
  dire('Je récupère tes projets…', 'travaille');
  const ok = await recuperer(); sauverVite();
  dire(ok ? 'Connecté ! Tes projets sont là, et enregistrés en ligne.' : 'Connecté, mais je n’arrive pas à récupérer tes projets. Je réessaierai.', ok ? 'content' : 'choc');
}

/* ---------- Démarrage ---------- */
appliquerStyle(); dessinerTouches();
if (nuage.compte) {
  integrerAttente(); if (D.projets.length) P = lePlusRecent();
} else { if (!D.projets.length) D.projets = exemples(); P = lePlusRecent(); }
function integrerAttente() { for (const d of Object.values(nuage.attente)) { if (d.id === 'style' || d.supprime) continue; const i = D.projets.findIndex(p => p.id === d.id); if (i < 0) D.projets.push(d); else if (d.maj > D.projets[i].maj) D.projets[i] = d; } }
corps.classList.toggle('charge', P === ATTENTE);
ouvrirFichier(P.actif); majClavier(); boutonLancer(); $('#pastille').hidden = !nuage.enAttente();
dire('Je réveille le compilateur…', 'travaille');
document.fonts?.ready.then(() => ed.mesurer());
if (nuage.compte) {
  Promise.race([recuperer(), new Promise(r => setTimeout(r, 9000, false))]).then(ok => {
    if (P === ATTENTE) { if (!D.projets.length) { const b = nouveauProjet('Brouillon', 'vide'); b.exemple = true; D.projets = [b]; } ouvrirProjet(lePlusRecent()); }
    corps.classList.remove('charge');
    if (!ok) dire('Pas d’internet : tes projets reviendront dès que ça capte. Tu peux écrire dans ce brouillon.', 'attend', () => recuperer());
  });
} else if (!L.vu) { L.vu = true; setTimeout(feuilleCompte, 500); }

/* ---------- Hors connexion et mises à jour ---------- */
if (navigator.serviceWorker && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').then(reg => {
  if (!reg) return;
  const proposer = sw => dire('Une nouvelle version est prête. Touche ici pour l’installer.', 'content', () => { sauverVite(); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); sw.postMessage('activer'); });
  const suivre = sw => sw?.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw); });
  if (reg.waiting && navigator.serviceWorker.controller) setTimeout(proposer, 4000, reg.waiting);
  suivre(reg.installing); reg.addEventListener('updatefound', () => suivre(reg.installing));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}, () => {});
pleinEcran(D.plein);
