// Картинка дорисовалась, перерисовалась или стала роликом — пост тот же: вещи, посылки и дела из него на месте; старые ключи узнаём.
import assert from 'node:assert/strict';

const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveMetadataDebounced() {}, saveSettingsDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
const C = await import('../core.js');
C.setApi({ hasChat: () => true, canonName: (n) => String(n || ''), sameName: (a, b) => a === b, shortName: String, worldState: () => ({}), parseDate: () => null, updatePrompt() {} });
const ins = `data-iig-instruction='{"style":"x","prompt":"two people at the window","aspect_ratio":"3:2"}'`;
const img = (src, o = '') => `Он кивнул.\n<img${o} ${ins} src="${src}">\nОна улыбнулась.`;
const gen = img('[IMG:GEN]'), done = img('/user/images/a.jpg', ' loading="lazy" decoding="async"'), again = done.replace('"aspect_ratio"', '"pm":"9b","aspect_ratio"').replace('a.jpg', 'b.jpg');
const film = `Он кивнул.\n<video controls loop muted playsinline preload="none" poster="/p.jpg" ${ins} src="/user/images/a.mp4"></video>\nОна улыбнулась.`;
const djb = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

const m = { name: 'Баки', mes: gen, is_user: false, swipe_id: 0 };
ctx.chat.push(m);
C.addItem('joy', { name: 'смешной день' }, { src: 'post', post: C.keyOf(m) });
const n = () => { C.bump(); return C.itemsOf('joy').length; };
assert.equal(n(), 1);
for (const [t, what] of [[done, 'дорисовалась'], [again, 'перерисовалась с другим промтом'], [film, 'стала роликом']]) { m.mes = t; assert.equal(n(), 1, `картинка ${what} — вещь на месте`); }
m.mes = done.replace('кивнул', 'ушёл'); assert.equal(n(), 0, 'другой текст — другой пост');
m.mes = done; m.swipe_id = 1; assert.equal(n(), 0, 'другой вариант — тоже');
// записи до 0.8.2: ключ вместе с картинкой, как она выглядела тогда
m.swipe_id = 0; m.mes = again;
const it = C.M().items[0];
it.post = `0:${djb(gen)}`; assert.equal(n(), 1, 'записано, пока картинка ещё рисовалась'); assert.equal(it.post, C.keyOf(m), 'и переехало под новый ключ');
it.post = `0:${djb(again)}`; assert.equal(n(), 1, 'записано уже с картинкой');
it.post = '0:нетакого'; assert.equal(n(), 0, 'чужой ключ не присваиваем');
// Life поправил текст (дописал хвост) и сказал об этом
it.post = C.keyOf(m); const was = m.mes; m.mes += '\nИ погасил свет.'; assert.equal(n(), 0); assert.ok(C.rekey(0, was)); assert.equal(n(), 1, 'дописали пост — вещь осталась за ним'); assert.equal(C.rekey(0, was), false);
console.log('дом · картинка в посте: все проверки прошли');
