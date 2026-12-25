"""Faux Firebase pour les tests : mêmes adresses et mêmes réponses que le vrai, mais en mémoire."""
import base64, json, re, time
from datetime import datetime, timezone
def iso(n): return datetime.fromtimestamp(n, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f') + 'Z'
class Base:
    def __init__(self): self.docs = {}; self.comptes = {}; self.coupe = False; self.lus = 0; self.heure = time.time()
    def brancher(self, contexte): contexte.route(re.compile(r'https://(identitytoolkit|securetoken|firestore)\.googleapis\.com/.*'), self.repondre)
    def tic(self): self.heure = max(self.heure + .001, time.time()); return iso(self.heure)
    def jeton(self, uid, email):
        b = lambda x: base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('='); t = int(time.time())
        return b({'alg': 'RS256', 'typ': 'JWT'}) + '.' + b({'sub': uid, 'user_id': uid, 'email': email, 'iat': t, 'auth_time': t, 'exp': t + 3600, 'firebase': {'sign_in_provider': 'password'}}) + '.x'
    def lisible(self): return {k.split('/')[-1]: json.loads(d['contenu']['stringValue']) for k, d in self.docs.items()}
    def repondre(self, route):
        q = route.request; u = q.url; h = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
        if self.coupe: return route.abort('internetdisconnected')
        if q.method == 'OPTIONS': return route.fulfill(status=200, headers=h)
        dire = lambda c, s=200: route.fulfill(status=s, headers=h, content_type='application/json', body=json.dumps(c)); non = lambda m: dire({'error': {'code': 400, 'message': m, 'errors': [{'message': m}]}}, 400)
        if 'securetoken' in u: uid = re.search(r'refresh_token=(\w+)', q.post_data)[1]; e = next(e for e, c in self.comptes.items() if c['uid'] == uid); j = self.jeton(uid, e); return dire({'access_token': j, 'id_token': j, 'expires_in': '3600', 'refresh_token': uid, 'user_id': uid})
        if 'identitytoolkit' in u:
            d = q.post_data_json or {}; e = d.get('email')
            if 'accounts:signUp' in u:
                if e in self.comptes: return non('EMAIL_EXISTS')
                self.comptes[e] = {'uid': f'u{len(self.comptes) + 1}', 'mdp': d['password']}
            elif 'signInWithPassword' in u:
                if self.comptes.get(e, {}).get('mdp') != d['password']: return non('INVALID_LOGIN_CREDENTIALS')
            elif 'accounts:lookup' in u:
                uid = json.loads(base64.urlsafe_b64decode(d['idToken'].split('.')[1] + '=='))['sub']; return dire({'users': [{'localId': uid, 'email': next(e for e, c in self.comptes.items() if c['uid'] == uid), 'emailVerified': False}]})
            else: return dire({'email': e})
            c = self.comptes[e]; return dire({'idToken': self.jeton(c['uid'], e), 'email': e, 'refreshToken': c['uid'], 'expiresIn': '3600', 'localId': c['uid']})
        uid = json.loads(base64.urlsafe_b64decode(q.headers['authorization'].split('.')[1] + '=='))['sub']; corps = json.loads(q.post_data)
        if ':commit' in u:
            t = self.tic()
            for w in corps['writes']:
                n = w['update']['name']; assert f'/comptes/{uid}/documents/' in n, 'écriture chez un autre'
                f = dict(w['update']['fields'])
                for x in w.get('updateTransforms', []): f[x['fieldPath']] = {'timestampValue': t}
                assert set(f) == {'maj', 'contenu', 'recu'} and 'integerValue' in f['maj'], f; self.docs[n] = f
            return dire({'writeResults': [{'updateTime': t}] * len(corps['writes']), 'commitTime': t})
        if ':runQuery' in u:
            assert f'/comptes/{uid}' in u, 'lecture chez un autre'; s = json.dumps(corps); m = re.search(r'"timestampValue": "(.*?)"', s) or re.search(r'"timestampValue": \{"seconds": "?(\d+)"?, "nanos": (\d+)', s)
            seuil = (m[1] if m and not m[1].isdigit() else iso(int(m[1]) + int(m[2]) / 1e9)) if m else ''; norme = lambda x: x.rstrip('Z').ljust(29, '0')
            ls = [{'document': {'name': n, 'fields': f, 'createTime': f['recu']['timestampValue'], 'updateTime': f['recu']['timestampValue']}, 'readTime': self.tic()} for n, f in self.docs.items() if f'/comptes/{uid}/' in n and (not seuil or norme(f['recu']['timestampValue']) > norme(seuil))]
            self.lus += len(ls); return dire(ls or [{'readTime': self.tic()}])
        return dire({}, 404)
