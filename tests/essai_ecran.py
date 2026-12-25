"""Essai de l'affichage : portrait, paysage, plein écran, clavier ouvert. python3 tests/essai_ecran.py"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
RACINE = os.path.join(os.path.dirname(__file__), '..'); PHOTOS = os.environ.get('PHOTOS'); ko = []
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(S, directory=RACINE)); threading.Thread(target=srv.serve_forever, daemon=True).start()
def verifier(nom, vrai, detail=''): print(('ok   ' if vrai else 'RATÉ ') + nom, '' if vrai else detail); vrai or ko.append(nom)
# Chrome n'a pas de clavier d'iPhone : on fait croire à la page que la partie visible rétrécit
FAUX = """(() => { const v = new EventTarget(); v.k = 0; v.offsetTop = 0; Object.defineProperty(v, 'height', { get: () => innerHeight - v.k }); Object.defineProperty(v, 'width', { get: () => innerWidth });
Object.defineProperty(window, 'visualViewport', { value: v }); window.clavier = k => { v.k = k; v.dispatchEvent(new Event('resize')); }; })()"""
TEXTE = '#include <iostream>\nusing namespace std;\n\nint main() {\n' + ''.join(f'    cout << "ligne {i}" << endl;\n' for i in range(5, 80)) + '    return 0;\n}\n'
MESURE = """() => { const r = document.querySelector('.cm-activeLine').getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect(); return { place: ((r.top + r.bottom) / 2 - m.top) / m.height, haut: m.height, texte: document.querySelector('.cm-activeLine').textContent }; }"""
DEBORDE = """() => [...document.querySelectorAll('#app button, #feuille button')].filter(b => b.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !b.closest('#onglets, #t-liste, #ecran, .corps') && (document.body.classList.contains('console') || !b.closest('#console'))).filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > visualViewport.height + 1); }).map(b => b.id || b.textContent)"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME')); erreurs = []
    for nom, (l, h), k in [('petit', (320, 568), 260), ('portrait', (393, 760), 336), ('paysage', (844, 390), 209), ('petit-paysage', (667, 375), 200), ('grand-paysage', (932, 430), 215)]:
        c = b.new_context(viewport={'width': l, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block'); c.add_init_script(FAUX); g = c.new_page(); couche = l > h
        g.on('pageerror', lambda e: erreurs.append(str(e)[:300])); photo = lambda n: PHOTOS and g.screenshot(path=f'{PHOTOS}/{nom}-{n}.png')
        def sain(q): d = g.evaluate(DEBORDE); verifier(f'{nom} : rien ne dépasse ({q})', not d, str(d))
        g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_function("/Prêt/.test(document.querySelector('#bulle').textContent)", timeout=90000); g.click('.option:has-text("Continuer sans compte")'); g.wait_for_timeout(300)
        g.evaluate("c=>{const v=document.querySelector('.cm-content').cmTile.root.view;v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", TEXTE); g.wait_for_timeout(200); photo('1-repos'); sain('au repos')
        def toucher(y):
            m = g.evaluate("(()=>{const m=document.querySelector('main').getBoundingClientRect();return [m.left,m.top,m.width,m.height]})()"); g.touchscreen.tap(m[0] + 150, m[1] + m[3] * y); g.wait_for_timeout(60)
        g.evaluate("document.querySelector('.cm-scroller').scrollTop=500"); g.wait_for_timeout(200)
        toucher(.9); vise = g.evaluate(MESURE)['texte']; g.evaluate(f'clavier({k})'); g.wait_for_timeout(1300); m = g.evaluate(MESURE); photo('2-clavier'); sain('clavier ouvert')
        verifier(f'{nom} : la ligne touchée est centrée au-dessus du clavier', .3 < m['place'] < .6 and m['texte'] == vise, f'{m} {vise}'); verifier(f'{nom} : au moins 4 lignes visibles', m['haut'] >= 4 * 23, str(m))
        for y in (.12, .88):
            toucher(y); vise = g.evaluate(MESURE)['texte']; g.wait_for_timeout(1000); m = g.evaluate(MESURE); verifier(f'{nom} : autre ligne touchée, recentrée', .3 < m['place'] < .6 and m['texte'] == vise, f'{m} {vise}')
        for _ in range(12): g.keyboard.press('Enter')
        g.keyboard.type('co'); g.wait_for_timeout(500); m = g.evaluate(MESURE); verifier(f'{nom} : la ligne reste visible en écrivant', .05 < m['place'] < .95, str(m)); photo('3-ecrire')
        g.click('#t-cacher'); g.evaluate('clavier(0)'); g.wait_for_timeout(400)
        if not couche:
            avant = g.evaluate(MESURE)['haut']; g.click('#b-plein'); g.wait_for_timeout(500); m = g.evaluate(MESURE); verifier(f'{nom} : le plein écran agrandit le code', m['haut'] > avant + 80, f"{avant} {m['haut']}"); g.wait_for_timeout(5200); photo('4-plein'); sain('plein écran')
        g.click('#b-lancer'); g.wait_for_function("/Terminé|erreur/.test(document.querySelector('#c-etat').textContent)", timeout=60000); g.wait_for_timeout(500); photo('5-console'); sain('console')
        g.click('.carte') if g.is_visible('button.carte') else None; g.wait_for_timeout(600); photo('5b-erreur')
        if g.evaluate("document.body.classList.contains('console')"): g.click('#c-fermer')
        g.wait_for_timeout(300); g.click('#b-projets'); g.wait_for_timeout(400); photo('6-projets'); sain('mes projets'); g.click('#feuille .tete button'); g.wait_for_timeout(300)
        if not couche: g.click('#b-plein'); g.wait_for_timeout(300); verifier(f'{nom} : on sort du plein écran', g.is_visible('#lancer'))
        # Le programme pose une question : la console et la réponse au-dessus du clavier
        g.evaluate("c=>{const v=document.querySelector('.cm-content').cmTile.root.view;v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", '#include <iostream>\nint main() { int n; std::cout << "Ton age ? "; std::cin >> n; std::cout << n + 1; }\n')
        g.click('#b-lancer' if couche else '#lancer'); g.wait_for_selector('#champ', timeout=60000); g.tap('#champ'); g.evaluate(f'clavier({k})'); g.wait_for_timeout(500); photo('8-saisie'); sain('saisie'); r = g.evaluate("(()=>{const a=document.querySelector('#champ').getBoundingClientRect(),e=document.querySelector('#ecran').getBoundingClientRect();return [a.bottom,visualViewport.height,e.height]})()")
        verifier(f'{nom} : la réponse et la question restent visibles', r[0] <= r[1] and r[2] > 40, str(r)); g.keyboard.type('20'); g.keyboard.press('Enter'); g.evaluate('clavier(0)'); g.wait_for_timeout(700); verifier(f'{nom} : le programme a reçu la réponse', '21' in g.inner_text('#ecran'), g.inner_text('#ecran')); g.click('#c-fermer'); g.wait_for_timeout(300)
        g.evaluate("c=>{const v=document.querySelector('.cm-content').cmTile.root.view;v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", TEXTE); g.evaluate("document.querySelector('.cm-scroller').scrollTop=500"); g.wait_for_timeout(200)
        # On tourne le téléphone pendant qu'on écrit
        toucher(.5); g.evaluate(f'clavier({k})'); g.wait_for_timeout(500); g.evaluate('visualViewport.k=205' if not couche else 'visualViewport.k=300'); g.set_viewport_size({'width': h, 'height': l}); g.evaluate("clavier(visualViewport.k)"); g.wait_for_timeout(1000); m = g.evaluate(MESURE); verifier(f'{nom} : toujours centré après rotation', .25 < m['place'] < .65, str(m)); photo('7-tourne'); sain('après rotation'); c.close()
    verifier('aucune erreur dans la page', not erreurs, str(erreurs[:4])); b.close()
print('\nTOUT EST BON' if not ko else f'\n{len(ko)} RATÉ(S) : ' + ', '.join(ko)); sys.exit(bool(ko))
