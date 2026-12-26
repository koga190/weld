//==================================================
// 溶接パス間温度測定　第8号　オフライン起動
//==================================================

// 【1】版番号と公開先でキャッシュを区別する。CSVは含めない。
const 保存庫名 = "weld-8-" + self.registration.scope;
const 保存対象 = [
    "./",
    "index.html",
    "app.js",
    "manifest.webmanifest",
    "192.png",
    "512.png"
];

// 【2】通信できるときにアプリ一式を保存する
async function 起動準備() {
    const 保存庫 = await caches.open(保存庫名);
    await 保存庫.addAll(保存対象);
}

self.oninstall = function (イベント) {
    イベント.waitUntil(起動準備());
};

// 【3】保存済みなら端末から読み、見つからなければ通信する
async function ファイル取得(要求) {
    const 保存庫 = await caches.open(保存庫名);
    const 保存済み = await 保存庫.match(要求);
    if (保存済み) return 保存済み;
    return fetch(要求);
}

self.onfetch = function (イベント) {
    イベント.respondWith(ファイル取得(イベント.request));
};
