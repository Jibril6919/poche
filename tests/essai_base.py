"""Les vraies règles Firebase, dans l'émulateur officiel (GitHub le lance à chaque push) :
npx firebase-tools emulators:exec --config base/firebase.json --project demo-poche "python3 tests/essai_base.py"
1. un compte ne peut ni lire, ni écrire, ni effacer chez un autre ; 2. l'appli enregistre et retrouve ses projets."""
import functools, http.server, json, os, sys, threading, urllib.error, urllib.request
from playwright.sync_api import sync_playwright
RACINE = os.path.join(os.path.dirname(__file__), '..'); ko = []
COMPTES, BASE = 'http://127.0.0.1:9099', 'http://127.0.0.1:8080'; DOCS = 'projects/demo-poche/databases/(default)/documents'
def verifier(nom, vrai, detail=''): print(('ok   ' if vrai else 'RATÉ ') + nom, '' if vrai else detail); vrai or ko.append(nom)

def appel(methode, adresse, corps=None, jeton=None):
    r = urllib.request.Request(adresse, method=methode, data=None if corps is None else json.dumps(corps).encode(), headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + jeton} if jeton else {})})
    try:
        with urllib.request.urlopen(r, timeout=30) as f: return f.status, json.loads(f.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:300]
def compte(email):
    c, r = appel('POST', f'{COMPTES}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=essai', {'email': email, 'password': 'essai1', 'returnSecureToken': True}); assert c == 200, r
    return r['localId'], r['idToken']
def ecrire(chemin, jeton, champs=None, heure=True):
    champs = champs or {'maj': {'integerValue': '1'}, 'contenu': {'stringValue': '{}'}}
    e = {'update': {'name': f'{DOCS}/{chemin}', 'fields': champs}}
    if heure: e['updateTransforms'] = [{'fieldPath': 'recu', 'setToServerValue': 'REQUEST_TIME'}]
    return appel('POST', f'{BASE}/v1/{DOCS}:commit', {'writes': [e]}, jeton)[0]
lire = lambda chemin, jeton=None: appel('GET', f'{BASE}/v1/{DOCS}/{chemin}', None, jeton)[0]
effacer = lambda chemin, jeton=None: appel('DELETE', f'{BASE}/v1/{DOCS}/{chemin}', None, jeton)[0]

(a, ja), (b, jb) = compte('a@exemple.fr'), compte('b@exemple.fr'); chez_a = f'comptes/{a}/documents/p1'
for nom, obtenu, voulu in [
    ('j’écris chez moi', lambda: ecrire(chez_a, ja), 200), ('je lis chez moi', lambda: lire(chez_a, ja), 200), ('je liste chez moi', lambda: lire(f'comptes/{a}/documents', ja), 200),
    ('un autre compte ne lit pas', lambda: lire(chez_a, jb), 403), ('ne liste pas', lambda: lire(f'comptes/{a}/documents', jb), 403), ('n’écrit pas', lambda: ecrire(chez_a, jb), 403),
    ('ne crée pas chez moi', lambda: ecrire(f'comptes/{a}/documents/p2', jb), 403), ('n’efface pas', lambda: effacer(chez_a, jb), 403),
    ('sans compte : pas de lecture', lambda: lire(chez_a), 403), ('sans compte : pas de liste', lambda: lire(f'comptes/{a}/documents'), 403), ('sans compte : pas d’écriture', lambda: ecrire(chez_a, None), 403),
    ('ailleurs dans la base : refusé', lambda: ecrire('autre/x', ja), 403), ('liste des comptes : refusée', lambda: lire('comptes', ja), 403),
    ('champ en trop refusé', lambda: ecrire(chez_a, ja, {'maj': {'integerValue': '1'}, 'contenu': {'stringValue': ''}, 'plus': {'stringValue': ''}}), 403),
    ('date inventée refusée', lambda: ecrire(chez_a, ja, {'maj': {'integerValue': '1'}, 'contenu': {'stringValue': ''}, 'recu': {'timestampValue': '2020-01-01T00:00:00Z'}}, False), 403),
    ('document énorme refusé', lambda: ecrire(chez_a, ja, {'maj': {'integerValue': '1'}, 'contenu': {'stringValue': 'x' * 900001}}), 403),
    ('j’efface chez moi', lambda: effacer(chez_a, ja), 200),
]: r = obtenu(); verifier(nom, r == voulu, f'réponse {r} au lieu de {voulu}')

# L'appli elle-même, branchée sur l'émulateur
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(S, directory=RACINE)); threading.Thread(target=srv.serve_forever, daemon=True).start()
REGLAGE = "export const FIREBASE={apiKey:'essai',authDomain:'x',projectId:'demo-poche',appId:'essai'};export const EMULATEUR={comptes:'http://127.0.0.1:9099',base:['127.0.0.1',8080]};"
CODE = "document.querySelector('.cm-content').cmTile.root.view"
with sync_playwright() as p:
    nav = p.chromium.launch(); erreurs = []
    def appareil():
        c = nav.new_context(viewport={'width': 393, 'height': 760}, has_touch=True, is_mobile=True, service_workers='block'); c.route('**/js/config.js*', lambda r: r.fulfill(body=REGLAGE, content_type='text/javascript'))
        g = c.new_page(); g.on('pageerror', lambda e: erreurs.append(str(e)[:300])); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_selector('#c-email', timeout=90000); g.wait_for_timeout(500); return g
    code = lambda g: g.evaluate(CODE + '.state.doc.toString()')
    g = appareil(); g.click('.option:has-text("Continuer sans compte")'); g.wait_for_timeout(300)
    g.evaluate("c=>{const v=" + CODE + ";v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", '// vrai essai\nint main() {}\n')
    g.click('#b-projets'); g.wait_for_timeout(300); g.click('.option:has-text("Mettre mes projets en ligne")'); g.wait_for_timeout(300)
    g.fill('#c-email', 'moi@exemple.fr'); g.fill('#c-mdp', 'essai1'); g.click('.grand'); g.wait_for_timeout(5000)
    reste = json.loads(g.evaluate("localStorage.getItem('poche++')") or '{}'); verifier('l’appli crée le compte et envoie tout', not reste.get('attente') and 'projets' not in reste and g.evaluate("!!localStorage.getItem('poche++compte')"), str(reste)[:300] + g.inner_text('body')[:300])
    h = appareil(); h.click('.option:has-text("déjà un compte")'); h.fill('#c-email', 'moi@exemple.fr'); h.fill('#c-mdp', 'essai1'); h.click('.grand'); h.wait_for_timeout(5000)
    verifier('et retrouve le projet sur un autre appareil', 'vrai essai' in code(h), code(h)[:200])
    h.evaluate("c=>{const v=" + CODE + ";v.dispatch({changes:{from:0,to:v.state.doc.length,insert:c}})}", '// deuxieme appareil\nint main() {}\n'); h.wait_for_timeout(3000)
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(2500); verifier('le premier prend la nouveauté', 'deuxieme appareil' in code(g), code(g)[:200])
    verifier('aucune erreur dans la page', not erreurs, str(erreurs[:4])); nav.close()
print('\nTOUT EST BON' if not ko else f'\n{len(ko)} RATÉ(S) : ' + ', '.join(ko)); sys.exit(bool(ko))
