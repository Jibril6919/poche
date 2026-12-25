"""Fausse base en ligne pour les tests : mêmes adresses et mêmes règles que Supabase, mais en mémoire."""
import json, re, time
class Base:
    def __init__(self): self.lignes = {}; self.envois = 0; self.coupe = False; self.mdp = 'essai'
    def brancher(self, contexte): contexte.route(re.compile(r'https://scnlqkrczyyyltkpixbh\.supabase\.co/.*'), self.repondre)
    def repondre(self, route):
        q = route.request; u = q.url; h = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
        if self.coupe: return route.abort('internetdisconnected')
        if q.method == 'OPTIONS': return route.fulfill(status=200, headers=h)
        dire = lambda c, s=200: route.fulfill(status=s, headers=h, content_type='application/json', body=json.dumps(c))
        if '/auth/v1/token' in u:
            d = q.post_data_json
            if d.get('password', self.mdp) != self.mdp: return dire({'code': 400, 'error_code': 'invalid_credentials', 'msg': 'Invalid login credentials'}, 400)
            import base64; b = lambda x: base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
            jeton = b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': 'u1', 'exp': int(time.time()) + 3600, 'role': 'authenticated'}) + '.x'
            return dire({'access_token': jeton, 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'refresh_token': 'r', 'user': {'id': '11111111-1111-1111-1111-111111111111', 'email': 'moi@exemple.fr', 'aud': 'authenticated', 'role': 'authenticated'}})
        if '/auth/v1/logout' in u: return route.fulfill(status=204, headers=h)
        if '/rest/v1/poche_documents' in u:
            assert 'eyJ' in q.headers.get('authorization', ''), 'requête sans compte'
            if q.method == 'POST':
                self.envois += 1
                for l in q.post_data_json: self.lignes[l['id']] = l
                return route.fulfill(status=201, headers=h)
            ls = list(self.lignes.values()); m = re.search(r'id=in\.(.*?)(&|$)', u)
            if m:
                from urllib.parse import unquote; ids = unquote(m[1]).strip('()').replace('"', '').split(','); ls = [l for l in ls if l['id'] in ids]
            return dire([{'id': l['id'], 'maj': l['maj'], **({'donnees': l['donnees']} if 'donnees' in u else {})} for l in ls])
        return dire({}, 404)
