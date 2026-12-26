// 公開先ごとにキャッシュを分ける
const cacheName = 'weld-7-' + self.registration.scope

// アプリの更新時は上の版番号も変更する。
// 下の一覧に測定記録やCSVは含めない。
const files = [
  './',
  'index.html',
  'app.js',
  'manifest.webmanifest',
  '192.png',
  '512.png'
]

// 初回のオンライン起動時に必要なファイルをまとめて保存する
async function prepare() {
  const cache = await caches.open(cacheName)
  await cache.addAll(files)
}

// インストール処理はファイルの保存が終わるまで待つ。
self.oninstall = event => {
  event.waitUntil(prepare())
}

// オフラインでも計測画面を開けるよう、保存済みファイルを優先する
async function load(request) {
  const cache = await caches.open(cacheName)
  const saved = await cache.match(request)
  return saved || fetch(request)
}

// 画面や画像を要求されたら上の load 関数で応答する。
self.onfetch = event => {
  event.respondWith(load(event.request))
}
