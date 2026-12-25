// L'éditeur de code (CodeMirror 6), réglé pour le téléphone.
import * as C from '../vendor/codemirror.js';
const { EditorState, Compartment, EditorSelection, Prec, EditorView, keymap, tags: t } = C;

const couleurs = C.HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.modifier, t.operatorKeyword, t.self, t.definitionKeyword, t.moduleKeyword], color: 'var(--c-mot)', fontWeight: '600' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName), t.standard(t.name)], color: 'var(--c-type)' },
  { tag: [t.string, t.character, t.special(t.string), t.escape], color: 'var(--c-texte)' },
  { tag: [t.number, t.bool, t.null, t.literal], color: 'var(--c-nombre)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName)), t.labelName], color: 'var(--c-fonction)' },
  { tag: [t.processingInstruction, t.meta, t.macroName], color: 'var(--c-pre)' },
  { tag: [t.lineComment, t.blockComment, t.comment], color: 'var(--c-note)', fontStyle: 'italic' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', background: 'transparent', color: 'var(--encre)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--police)', lineHeight: 'var(--interligne)', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' },
  // 16px sur la zone de saisie : l'iPhone ne zoome pas. La taille choisie est sur les lignes.
  '.cm-content': { fontSize: '16px', padding: '8px 0 45vh', caretColor: 'var(--accent)' },
  '.cm-line': { fontSize: 'var(--taille)', lineHeight: 'var(--interligne)', padding: '0 14px 0 6px', fontVariantLigatures: 'none' },
  '.cm-gutters': { background: 'var(--fond)', border: 'none', color: 'var(--c-note)', fontSize: 'calc(var(--taille) - 3px)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 6px 0 8px', minWidth: '30px', lineHeight: 'var(--interligne)' },
  '.cm-activeLine': { background: 'color-mix(in srgb, var(--accent) 11%, transparent)' },
  '.cm-activeLineGutter': { background: 'transparent', color: 'var(--accent)' },
  '.cm-cursor': { borderLeft: '2.5px solid var(--accent)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { background: 'color-mix(in srgb, var(--accent) 34%, transparent) !important' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { background: 'color-mix(in srgb, var(--accent) 30%, transparent)', borderRadius: '3px', outline: 'none' },
  '.cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket': { background: 'transparent', color: 'var(--ko)' },
  '.cm-tooltip': { background: 'var(--fond3)', color: 'var(--encre)', border: '1px solid var(--trait)', borderRadius: '10px', overflow: 'hidden', maxWidth: '86vw' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--police)', fontSize: '14px', maxHeight: '152px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '7px 12px', lineHeight: '1.3' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { background: 'var(--accent)', color: 'var(--sur-accent)' },
  '.cm-completionIcon': { display: 'none' },
  '.cm-completionMatchedText': { textDecoration: 'none', color: 'var(--accent)', fontWeight: '700' },
  'li[aria-selected] .cm-completionMatchedText': { color: 'inherit' },
  '.cm-diagnostic': { padding: '8px 12px', fontFamily: 'var(--texte)', fontSize: '14px', lineHeight: '1.4', borderLeft: 'none' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--ko) 1.5px', textUnderlineOffset: '4px' },
  '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy var(--attention) 1.5px', textUnderlineOffset: '4px' },
  '.cm-lintPoint:after': { display: 'none' },
  '.cm-lintPoint': { borderBottom: '3px solid var(--ko)', padding: '0 3px' },
  '.cm-gutter-lint': { width: '10px' },
  '.cm-gutter-lint .cm-gutterElement': { padding: '0' },
  '.cm-lint-marker': { width: '6px', height: '100%', marginLeft: '2px', borderRadius: '3px', content: 'none !important' },
  '.cm-lint-marker-error': { background: 'var(--ko)' }, '.cm-lint-marker-warning': { background: 'var(--attention)' },
  '.cm-highlightTab': { backgroundImage: 'none', position: 'relative', boxShadow: 'inset 3px 0 0 color-mix(in srgb, var(--accent) 70%, transparent)' },
  '.cm-highlightSpace': { backgroundImage: 'none' },
  '.cm-snippetField': { background: 'color-mix(in srgb, var(--accent) 22%, transparent)', borderRadius: '3px' },
});

// Coloration du Makefile
const makefile = C.StreamLanguage.define({
  startState: () => ({ recette: false }),
  token(f, e) {
    if (f.sol()) { e.recette = f.peek() === '\t'; e.debut = true; }
    if (f.eatSpace()) return null;
    if (f.match(/^#.*/)) return 'comment';
    if (f.match(/^\$[({][^)}]*[)}]|^\$[@<^+*?]/)) return 'number';
    if (e.debut && !e.recette) { e.debut = false; if (f.match(/^[\w.-]+(?=\s*(:=|\+=|\?=|=))/)) return 'typeName'; if (f.match(/^[^\s:=]+(?=[^:=]*:(?!=))/)) return 'keyword'; }
    e.debut = false;
    if (f.match(/^-[\w=+]+/)) return 'meta';
    if (e.recette && f.match(/^(g\+\+|gcc|rm|echo|mkdir|clang\+\+)\b/)) return 'labelName';
    f.next(); f.eatWhile(/[\w./%]/); return null;
  },
});

const MOTS = 'auto bool break case catch char class const constexpr continue default delete do double else enum explicit false float for friend if inline int long namespace new nullptr operator override private protected public return short signed sizeof static struct switch template this throw true try typedef typename unsigned using virtual void while'.split(' ');
const STD = 'cout cin cerr endl string vector assert include iostream cassert cmath cstdlib fstream iomanip std getline sqrt pow rand srand printf scanf push_back size begin end'.split(' ');
const TYPES = [...MOTS.map(m => ({ label: m, type: 'keyword', boost: 1 })), ...STD.map(m => ({ label: m, type: 'function' }))];

export class Editeur {
  // options : { parent, change(texte), autresTextes(), curseur(position), focus(bool) }
  constructor(options) {
    this.o = options; this.etats = new Map(); this.nom = null;
    this.cRepli = new Compartment(); this.cNumeros = new Compartment();
    this.repli = false; this.numeros = true;
    this.vue = new EditorView({ parent: options.parent, state: EditorState.create({ doc: '' }) });
  }

  reglages() { return [this.cRepli.reconfigure(this.repli ? EditorView.lineWrapping : []), this.cNumeros.reconfigure(this.numeros ? [C.lineNumbers(), C.highlightActiveLineGutter()] : [])]; }

  extensions(nom) {
    const mk = /makefile$/i.test(nom), code = /\.(cpp|cc|cxx|c|h|hpp)$/i.test(nom);
    return [
      theme, C.syntaxHighlighting(couleurs), C.history(), C.drawSelection(), C.highlightActiveLine(),
      C.bracketMatching(), C.lintGutter({ hoverTime: 100 }),
      this.cRepli.of(this.repli ? EditorView.lineWrapping : []), this.cNumeros.of(this.numeros ? [C.lineNumbers(), C.highlightActiveLineGutter()] : []),
      EditorState.tabSize.of(4), C.indentUnit.of(mk ? '\t' : '    '),
      code ? [C.cpp(), C.indentOnInput(), C.closeBrackets(), C.autocompletion({ override: [c => this.completer(c)], selectOnOpen: false, icons: false, maxRenderedOptions: 12 })] : [],
      mk ? [makefile, C.highlightWhitespace()] : [],
      Prec.high(keymap.of([{ key: 'Tab', run: v => this.tab(v) }])),
      keymap.of([...C.closeBracketsKeymap, ...C.completionKeymap, ...C.historyKeymap, ...C.defaultKeymap]),
      EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', autocomplete: 'off', 'data-gramm': 'false', 'aria-label': 'Code de ' + nom }),
      // Le clavier de l'iPhone remplace les guillemets droits par des guillemets courbes, que le C++ refuse
      EditorState.transactionFilter.of(tr => {
        if (!tr.docChanged || !tr.isUserEvent('input') || !code) return tr;
        let toucher = false; const ch = [];
        tr.changes.iterChanges((a, b, _c, _d, ins) => { const s = ins.toString(), n = s.replace(/[“”„«»]/g, '"').replace(/[‘’‚]/g, "'").replace(/—/g, '--').replace(/…/g, '...').replace(/\u00a0/g, ' '); if (n !== s) toucher = true; ch.push({ from: a, to: b, insert: n }); });
        return toucher ? [{ changes: ch, selection: EditorSelection.cursor(ch.at(-1).from + ch.at(-1).insert.length), userEvent: 'input.type' }] : tr;
      }),
      // En écrivant, la ligne du curseur ne colle jamais au bord ni au clavier
      EditorView.scrollMargins.of(v => { const m = Math.min(v.defaultLineHeight * 1.6, v.scrollDOM.clientHeight / 4); return { top: m, bottom: m }; }),
      // Les suggestions restent dans la zone du code, jamais sur les touches ni sous le clavier
      C.tooltips({ tooltipSpace: v => { const r = v.scrollDOM.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; } }),
      EditorView.domEventHandlers({ click: () => { this.o.touche?.(); } }),
      EditorView.updateListener.of(u => {
        if (u.docChanged) this.o.change(u.state.doc.toString());
        if (u.docChanged || u.selectionSet) this.o.curseur?.();
        if (u.focusChanged) this.o.focus?.(u.view.hasFocus);
      }),
    ];
  }

  ouvrir(cle, nom, texte) {
    if (this.nom) this.etats.set(this.cle, { etat: this.vue.state, haut: this.vue.scrollDOM.scrollTop });
    this.cle = cle; this.nom = nom;
    const g = this.etats.get(cle), reprise = g && g.etat.doc.toString() === texte;
    this.vue.setState(reprise ? g.etat : EditorState.create({ doc: texte, extensions: this.extensions(nom) }));
    if (reprise) { this.vue.dispatch({ effects: this.reglages() }); requestAnimationFrame(() => { this.vue.scrollDOM.scrollTop = g.haut; }); }
    else this.vue.scrollDOM.scrollTop = 0;
    this.vue.scrollDOM.scrollLeft = 0;
  }
  oublier(cle) { this.etats.delete(cle); }
  affichage({ repli, numeros }) { this.repli = repli; this.numeros = numeros; if (this.nom) this.vue.dispatch({ effects: this.reglages() }); }
  mesurer() { this.vue.requestMeasure(); }

  completer(c) {
    const mot = c.matchBefore(/[A-Za-z_]\w*/);
    if (!c.explicit && (!mot || mot.text.length < 2)) return null;
    const avant = c.state.sliceDoc(Math.max(0, (mot?.from ?? c.pos) - 1), mot?.from ?? c.pos); if (/["\d]/.test(avant)) return null;
    const vus = new Set(TYPES.map(x => x.label)), opts = [...TYPES];
    for (const txt of [c.state.doc.toString(), ...this.o.autresTextes()]) for (const m of txt.matchAll(/[A-Za-z_]\w{2,}/g)) if (!vus.has(m[0]) && m[0] !== mot?.text) { vus.add(m[0]); opts.push({ label: m[0], type: 'variable', boost: 2 }); if (vus.size > 1500) break; }
    return { from: mot ? mot.from : c.pos, options: opts, validFor: /^\w*$/ };
  }

  tab(v = this.vue) {
    if (C.hasNextSnippetField(v.state)) return C.nextSnippetField(v);
    if (/makefile$/i.test(this.nom) || !v.state.selection.main.empty) return /makefile$/i.test(this.nom) && v.state.selection.main.empty ? C.insertTab(v) : C.indentMore(v);
    const { head } = v.state.selection.main, col = head - v.state.doc.lineAt(head).from;
    v.dispatch({ changes: { from: head, insert: ' '.repeat(4 - col % 4) }, selection: EditorSelection.cursor(head + 4 - col % 4), userEvent: 'input.type', scrollIntoView: true });
    return true;
  }
  // Tape un symbole ; les paires se ferment toutes seules, avec le curseur au milieu
  symbole(s) {
    const v = this.vue, sel = v.state.selection.main; let place = s.length, insere = s;
    if (s === '{}') { const ligne = v.state.doc.lineAt(sel.head); if (sel.empty && !v.state.sliceDoc(sel.head, ligne.to).trim()) { this.bloc('{\n\t${}\n}'); return; } }
    if (s.length === 1 && v.state.sliceDoc(sel.head, sel.head + 1) === s && '"\')]};'.includes(s) && sel.empty) { v.dispatch({ selection: EditorSelection.cursor(sel.head + 1) }); v.focus(); return; }
    const paire = { '{}': 1, '()': 1, '[]': 1, '"': '""', "'": "''" }[s];
    if (paire) { const p = paire === 1 ? s : paire; insere = p[0] + v.state.sliceDoc(sel.from, sel.to) + p[1]; place = insere.length - 1; }
    v.dispatch({ changes: { from: sel.from, to: sel.to, insert: insere }, selection: EditorSelection.cursor(sel.from + place), userEvent: 'input.type', scrollIntoView: true });
    v.focus();
  }
  bloc(modele) { const v = this.vue, s = v.state.selection.main; C.snippet(modele)(v, null, s.from, s.to); v.focus(); }
  bouger(d) { ({ g: C.cursorCharLeft, d: C.cursorCharRight, h: C.cursorLineUp, b: C.cursorLineDown })[d](this.vue); this.vue.focus(); }
  annuler() { C.undo(this.vue); } refaire() { C.redo(this.vue); }
  profondeur() { return [C.undoDepth(this.vue.state), C.redoDepth(this.vue.state)]; }
  quitter() { this.vue.contentDOM.blur(); }

  aller(ligne, col = 1) {
    const d = this.vue.state.doc, l = d.line(Math.min(Math.max(1, ligne), d.lines)), p = Math.min(l.from + Math.max(0, col - 1), l.to);
    this.vue.dispatch({ selection: EditorSelection.cursor(p), effects: EditorView.scrollIntoView(p, { y: 'center' }) });
  }
  // Amène en douceur la ligne du curseur au milieu de la partie visible
  centrer() {
    const v = this.vue, s = v.scrollDOM, { main } = v.state.selection; if (!main.empty) return;
    const c = v.coordsAtPos(main.head), cadre = s.getBoundingClientRect();
    if (!c) { v.dispatch({ effects: EditorView.scrollIntoView(main.head, { y: 'center' }) }); return; }
    const ecart = (c.top + c.bottom) / 2 - (cadre.top + cadre.height * .45);
    const gauche = this.repli ? 0 : c.left > cadre.right - 40 ? c.left - cadre.right + 90 : c.left < cadre.left + 50 ? c.left - cadre.left - 90 : 0;
    if (Math.abs(ecart) > 6 || gauche) s.scrollBy({ top: ecart, left: gauche, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  signaler(liste) {
    const s = this.vue.state, d = s.doc;
    this.vue.dispatch(C.setDiagnostics(s, liste.filter(x => x.ligne >= 1 && x.ligne <= d.lines).map(x => {
      const l = d.line(x.ligne); let from = Math.min(l.from + Math.max(0, x.col - 1), l.to); const m = /^(\w+|\S)/.exec(d.sliceString(from, l.to)); let to = from + (m ? m[0].length : 0);
      if (to === from) { const f = /\S+\s*$/.exec(l.text.slice(0, from - l.from)); if (f) from = l.from + f.index; }
      return { from, to, severity: x.genre === 'erreur' ? 'error' : 'warning', message: x.explication || x.message };
    }).sort((a, b) => a.from - b.from)));
  }
}
