"""Essai complet sur un écran de téléphone : python3 tests/essai.py (il faut playwright)."""
import http.server, threading, functools, os, sys, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__)); from faux_firebase import Base
RACINE = os.path.join(os.path.dirname(__file__), '..'); PHOTOS = os.environ.get('PHOTOS')
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(S, directory=RACINE)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ADR = f'http://localhost:{srv.server_port}/'; ko = []
def verifier(nom, vrai, detail=''): print(('ok   ' if vrai else 'RATÉ ') + nom, '' if vrai else detail); vrai or ko.append(nom)
def pret(g): g.wait_for_function("document.querySelector('#lancer') && /Prêt|Connecté|internet|récupère/.test(document.querySelector('#bulle').textContent)", timeout=90000)
def lancer(g):
    g.click('#lancer'); g.wait_for_timeout(200); g.wait_for_function("document.querySelector('#lancer span').textContent==='Lancer'||/À toi/.test(document.querySelector('#c-etat').textContent)", timeout=90000); return g.inner_text('#ecran')
def code(g): return g.evaluate("document.querySelector('.cm-content').cmTile.root.view.state.doc.toString()")
def met(g, c): g.evaluate("c=>{const v=document.querySelector('.cm-content').cmTile.root.view;v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", c)
local = lambda g: json.loads(g.evaluate("localStorage.getItem('poche++')") or '{}')
photo = lambda g, n: PHOTOS and g.screenshot(path=f'{PHOTOS}/{n}.png')
def ouvrir_compte(g): g.click('#b-projets'); g.wait_for_timeout(300); g.click('.option:has-text("Mon compte"), .option:has-text("Mettre mes projets en ligne")'); g.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME')); base = Base(); erreurs = []
    def appareil(sw='block'):
        c = b.new_context(viewport={'width': 393, 'height': 760}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers=sw); base.brancher(c); g = c.new_page()
        g.on('pageerror', lambda e: erreurs.append(str(e)[:300])); g.goto(ADR); return c, g
    # 1. Premier démarrage, sans compte
    c1, g = appareil(); pret(g); g.wait_for_selector('#c-email', timeout=5000); g.wait_for_timeout(400); photo(g, '1-connexion'); verifier('la connexion est proposée au premier démarrage', True)
    g.click('.option:has-text("Continuer sans compte")'); g.wait_for_timeout(300); met(g, '#include <iostream>\nint main() { std::cout << "salut"; return 0; }\n')
    verifier('compile et lance', 'salut' in lancer(g), g.inner_text('#ecran')); g.click('#c-fermer')
    # 2. Connexion : ce qui était sur le téléphone part en ligne et s'efface d'ici
    ouvrir_compte(g); g.fill('#c-email', 'moi@exemple.fr'); g.fill('#c-mdp', 'essai1'); g.click('.grand'); g.wait_for_timeout(2500); en_ligne = lambda: json.dumps(base.lisible())
    verifier('création du compte, et le projet est en ligne', 'salut' in en_ligne(), en_ligne()[:200] + g.inner_text('#bulle'))
    verifier('rien ne reste sur le téléphone', 'projets' not in local(g) and not local(g).get('attente'), str(local(g))[:300])
    # 3. Autre appareil
    c2, h = appareil(); pret(h); h.wait_for_selector('#c-email'); h.wait_for_timeout(300); h.click('.option:has-text("déjà un compte")'); h.fill('#c-email', 'moi@exemple.fr'); h.fill('#c-mdp', 'fausse'); h.click('.grand'); h.wait_for_timeout(900); verifier('mauvais mot de passe expliqué', 'incorrect' in h.inner_text('.avis'), h.inner_text('.avis'))
    h.click('.option:has-text("oublié")'); h.wait_for_timeout(500); verifier('mot de passe oublié', 'Email envoyé' in h.inner_text('.option:has-text("oublié")')); photo(h, '1b-oubli')
    h.fill('#c-mdp', 'essai1'); h.click('.grand'); h.wait_for_timeout(1800)
    verifier('retrouvé sur un autre appareil', 'salut' in code(h), code(h)); met(h, code(h).replace('salut', 'bonjour')); h.wait_for_timeout(1800)
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(800); verifier('le premier appareil prend la nouveauté', 'bonjour' in code(g), code(g))
    # 4. Redémarrage
    g.reload(); g.wait_for_timeout(1500); pret(g); verifier('retrouvé après redémarrage', 'bonjour' in code(g), code(g))
    # 5. Coupure : on écrit sans internet, rien n'est perdu
    base.coupe = True; met(g, code(g).replace('bonjour', 'tunnel')); g.wait_for_timeout(1600); verifier('gardé en attente pendant la coupure', 'tunnel' in json.dumps(local(g).get('attente', {})), str(local(g))[:200]); verifier('la pastille le signale', g.is_visible('#pastille'))
    g.reload(); g.wait_for_timeout(2500); verifier('toujours là après redémarrage sans internet', 'tunnel' in code(g), code(g))
    base.coupe = False; g.evaluate("dispatchEvent(new Event('online'))"); g.wait_for_timeout(1500); verifier('envoyé au retour d’internet', 'tunnel' in en_ligne()); verifier('puis effacé du téléphone', not local(g).get('attente') and 'projets' not in local(g), str(local(g))[:200])
    # 6. Garder hors connexion
    ouvrir_compte(g); photo(g, '2-compte'); g.click('.reglage:has-text("hors connexion")'); g.wait_for_timeout(300); verifier('copie gardée si on le demande', 'tunnel' in json.dumps(local(g).get('projets', '')))
    g.click('.reglage:has-text("hors connexion")'); g.wait_for_timeout(300); verifier('et retirée sinon', 'projets' not in local(g)); g.click('#feuille .tete button')
    # 7. Suppression, puis déconnexion
    g.wait_for_timeout(300); g.click('#b-projets'); g.wait_for_timeout(300); g.click('.ligne .rond'); g.wait_for_timeout(300); g.click('.danger'); g.click('.danger'); g.wait_for_timeout(1800); verifier('suppression envoyée', any(d.get('supprime') for d in base.lisible().values())); g.click('#feuille .tete button')
    h.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); h.wait_for_timeout(900); verifier('supprimé aussi sur l’autre appareil', 'tunnel' not in code(h) and 'bonjour' not in code(h), code(h)[:80])
    ouvrir_compte(g); g.click('.option:has-text("Se déconnecter")'); g.wait_for_timeout(900); verifier('déconnexion', g.evaluate("!localStorage.getItem('poche++compte')"))
    # 7b. Importer un .zip : dossiers gardés, accents Windows, fichiers inutiles laissés, .zip abîmé expliqué
    import io, zipfile
    def fabrique(d):
        t = io.BytesIO()
        with zipfile.ZipFile(t, 'w', zipfile.ZIP_DEFLATED) as z: [z.writestr(n, c) for n, c in d.items()]
        return t.getvalue()
    def importer(nom, octets): g.set_input_files('#importer-zip', {'name': nom, 'mimeType': 'application/zip', 'buffer': octets}); g.wait_for_timeout(700)
    tp = {'TP3/src/main.cpp': '#include "Point.h"\n#include <iostream>\nint main() { Point p; std::cout << "x=" << p.x(); }\n', 'TP3/src/Point.cpp': '// été\n#include "Point.h"\nint Point::x() { return 42; }\n'.encode('cp1252'),
          'TP3/include/Point.h': '#ifndef P\n#define P\nclass Point { public: int x(); };\n#endif\n', 'TP3/photo.png': b'\x89PNG', 'TP3/.git/config': 'x', '__MACOSX/TP3/._main.cpp': 'x'}
    importer('TP3.zip', fabrique(tp)); pr = lambda: local(g)['projets'][-1]; noms = sorted(f['nom'] for f in pr()['fichiers'])
    verifier('.zip importé avec ses dossiers', pr()['nom'] == 'TP3' and noms == ['include/Point.h', 'src/Point.cpp', 'src/main.cpp'] and pr()['actif'] == 'src/main.cpp', str(noms)); verifier('les accents Windows sont gardés', 'été' in json.dumps(pr(), ensure_ascii=False))
    photo(g, '4-zip'); verifier('le .zip importé compile sans Makefile', 'x=42' in lancer(g), g.inner_text('#ecran')); g.click('#c-fermer')
    importer('TP4.zip', fabrique({**tp, 'TP3/Makefile': 'prog: main.o Point.o\n\tg++ main.o Point.o -o prog\nmain.o: src/main.cpp\n\tg++ -Iinclude -c src/main.cpp -o main.o\nPoint.o: src/Point.cpp\n\tg++ -Iinclude -c src/Point.cpp -o Point.o\n'}))
    verifier('le .zip importé compile avec son Makefile', pr()['make'] and 'x=42' in lancer(g), g.inner_text('#ecran')); g.click('#c-fermer')
    avant = len(local(g)['projets']); importer('faux.zip', b'pas un zip'); verifier('.zip abîmé expliqué', 'pas un .zip' in g.inner_text('#bulle') and len(local(g)['projets']) == avant, g.inner_text('#bulle'))
    importer('gros.zip', fabrique({'main.cpp': 'int main(){}', 'gros.txt': 'a' * 900000})); verifier('.zip trop gros expliqué', 'trop gros' in g.inner_text('#bulle'))
    aller = g.evaluate("async () => { const m = await import('./js/stockage.js'); const r = await m.dezip(await m.zip([{ nom: 'a/é b.cpp'.normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''), texte: 'é' }, { nom: 'c.h', texte: '' }]).arrayBuffer()); return r.fichiers; }"); verifier('un .zip récupéré se réimporte', aller == [['a/e b.cpp', 'é'], ['c.h', '']], str(aller))
    g.click('#b-projets'); g.wait_for_timeout(400); photo(g, '5-projets'); g.click('#feuille .tete button')
    # 7c. Dès « Prêt », le compilateur est entièrement rangé dans le téléphone
    c4, q = appareil(); pret(q); rangees = q.evaluate("() => new Promise(ok => { const r = indexedDB.open('poche-moteur', 1); r.onsuccess = () => { const k = r.result.transaction('f').objectStore('f').getAllKeys(); k.onsuccess = () => ok(k.result); }; })"); verifier('le compilateur est rangé avant « Prêt »', len(rangees) == 6, str(rangees)); c4.close()
    # 8. Appli ouverte sans internet, compilateur compris
    c3, k = appareil('allow'); pret(k); k.wait_for_timeout(2500); k.evaluate("navigator.serviceWorker.ready.then(()=>1)"); k.reload(); k.wait_for_timeout(1500); srv.shutdown(); srv.server_close(); c3.set_offline(True); k.reload(); k.wait_for_timeout(1500); pret(k)
    if k.is_visible('#feuille .option:has-text("Continuer")'): k.click('.option:has-text("Continuer")'); k.wait_for_timeout(300)
    met(k, '#include <iostream>\nint main() { std::cout << "avion"; }\n'); verifier('compile sans internet', 'avion' in lancer(k), k.inner_text('#ecran')); photo(k, '3-hors-ligne')
    verifier('aucune erreur dans la page', not erreurs, str(erreurs[:4])); b.close()
print('\nTOUT EST BON' if not ko else f'\n{len(ko)} RATÉ(S) : ' + ', '.join(ko)); sys.exit(bool(ko))
