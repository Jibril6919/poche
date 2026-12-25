// Garde l'appli elle-même dans le téléphone (environ 1,3 Mo) pour l'ouvrir sans internet.
// Le compilateur est rangé à part, par js/ouvrier-compile.js. Les projets ne passent jamais par ici.
const VERSION = '2d5aac4638';
const FICHIERS = [
 './',
 'style.css',
 'manifest.webmanifest',
 'js/app.js',
 'js/chat.js',
 'js/config.js',
 'js/editeur.js',
 'js/erreurs.js',
 'js/make.js',
 'js/moteur.js',
 'js/ouvrier-compile.js',
 'js/ouvrier-lance.js',
 'js/stockage.js',
 'js/theme.js',
 'js/wasi.js',
 'vendor/codemirror.js',
 'vendor/firebase.js',
 'polices/fira-code-latin-400-normal.woff2',
 'polices/fira-code-latin-600-normal.woff2',
 'polices/ibm-plex-mono-latin-400-italic.woff2',
 'polices/ibm-plex-mono-latin-400-normal.woff2',
 'polices/ibm-plex-mono-latin-600-normal.woff2',
 'polices/jetbrains-mono-latin-400-italic.woff2',
 'polices/jetbrains-mono-latin-400-normal.woff2',
 'polices/jetbrains-mono-latin-600-normal.woff2',
 'polices/nunito-latin-500-normal.woff2',
 'polices/nunito-latin-700-normal.woff2',
 'polices/nunito-latin-800-normal.woff2',
 'polices/pixelify-sans-latin-500-normal.woff2',
 'polices/pixelify-sans-latin-600-normal.woff2',
 'polices/polices.css',
 'polices/vt323-latin-400-normal.woff2',
 'icones/apple-touch-icon.png',
 'icones/icone-192.png',
 'icones/icone-512.png',
 'icones/icone-masque-512.png',
 'moteur/bundle.js'
];
const CACHE = 'poche-' + VERSION;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('poche-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.gz')) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
