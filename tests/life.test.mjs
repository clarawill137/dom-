// 0.6 — Дом для карты Life: дом эпохи как место, комнаты по месту Horae, вещи из истории в комнате,
// люди в домике по Мизансцене Life (у окна, на диване). Без таверны.
import assert from 'node:assert/strict';

const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveMetadataDebounced() {}, saveSettingsDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
let date = '21.11.2024', loc = 'Дом над лавкой Марко · Кухня';
let items = {};
let stage = {};
let inHome = null;
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
const api = {
    worldState: () => ({ timestamp: { story_date: date, story_time: '21:10' }, scene: { location: loc, characters_present: ['Баки'] }, items }),
    parseDate: (s) => { const m = String(s).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; },
    canonName: (n) => String(n || '').trim(), sameName: (a, b) => norm(a) === norm(b), shortName: (n) => String(n).split(' ')[0],
    chatMeta: () => (ctx.chatMetadata.life ||= {}), saveMeta() {}, updatePrompt() {}, hasChat: () => true, avatarUrl: () => '',
    stagePos: (n) => stage[n] || null,
    map: { inHome: (l) => (inHome ? inHome(l) : /марко|^кухня$/i.test(l)) },
};
const C = await import('../core.js');
const D = await import('../data.js');
const Doll = await import('../doll.js');
C.setApi(api);

// 1. дом 2024: имя на карте, этажи сверху вниз, только этажи с комнатами
let h = C.homeInfo();
assert.equal(h.id, '2024');
assert.equal(h.place, 'Дом над лавкой Марко');
assert.deepEqual(h.floors.map(f => f.id), ['roof', 'f4', 'f3', 'f2', 'f1', 'yard']);
assert.ok(h.rooms.some(r => r.id === 'kitchen' && r.floor === 'f2'));
assert.ok(h.rooms.find(r => r.id === 'gym').link, 'зал — мостик в Ангар, но всё равно комната');

// 2. комната по месту: по последней части, «Тренировочный зал» — не гостиная
assert.equal(C.roomOfLoc('Дом над лавкой Марко · Кухня')?.id, 'kitchen');
assert.equal(C.roomOfLoc('Кухня')?.id, 'kitchen');
assert.equal(C.roomOfLoc('Дом над лавкой Марко · Тренировочный зал')?.id, 'gym');
assert.equal(C.roomOfLoc('Дом над лавкой Марко · Гостиная')?.id, 'living');
assert.equal(C.roomOfLoc('Бруклин'), null);

// 3. вещи из истории: только в доме, только эта комната, в руках — нет
items = {
    'Ключи от «Доджа»': { icon: '🔑', location: 'Дом над лавкой Марко · Кухня', description: 'на крючке у двери' },
    'Пистолет Баки': { icon: '🔫', location: 'Дом над лавкой Марко · Спальня' },
    'Нож': { icon: '🔪', location: 'Кухня', holder: 'Баки' },
    'Кофейник': { icon: '☕', location: 'Бар «Ржавый якорь» · Кухня' },
    'Фото Стива': { icon: '🖼', location: 'Кухня' },
};
const kit = D.roomById('kitchen');
const got = C.storyItemsIn(kit).map(x => x.name).sort();
assert.deepEqual(got, ['Ключи от «Доджа»', 'Фото Стива']);
assert.equal(C.storyItemsIn(D.roomById('bedroom'))[0].name, 'Пистолет Баки');

// 4. эпохи и места: 2013 — однушка (комната = весь дом), 2017 — поляна и «Скиталец», 1943 — лагерь
date = '10.06.2013'; h = C.homeInfo();
assert.equal(h.place, 'Квартира в Адской кухне');
assert.ok(h.rooms.find(r => r.id === 'hk_room').self);
date = '10.01.2017'; h = C.homeInfo();
assert.equal(h.site.id, 'trailer'); assert.equal(h.place, 'Поляна в Вайоминге');
assert.deepEqual(h.rooms.map(r => r.id).sort(), ['barn', 'trailer']);
date = '10.06.2017'; h = C.homeInfo();
assert.equal(h.site.id, 'ship'); assert.equal(h.place, '«Скиталец»');
assert.ok(h.rooms.some(r => r.id === 'galley'));
date = '10.12.1943'; h = C.homeInfo();
assert.equal(h.place, 'Лагерь в лесах Юры');
date = '21.11.2024';

// 5. Мизансцена → домик: «у плиты» — к плите, «сидит на диване» — на диване, «у окна» — у окна на стене
const kitchenState = Doll.roomState('kitchen');
const stove = kitchenState.furn.find(p => p.t === 'stove');
assert.ok(stove, 'в кухне по раскладке есть плита');
const s1 = Doll.stageSpot(kitchenState, 'у плиты', 'stand', []);
assert.ok(s1 && s1[2] === 0);
const box = Doll.boxesOf(stove);
const near = (pt, p) => { const xs = Doll.boxesOf(p); const a = { x0: Math.min(...xs.map(b => b[0])), x1: Math.max(...xs.map(b => b[0] + b[3])), y0: Math.min(...xs.map(b => b[1])), y1: Math.max(...xs.map(b => b[1] + b[4])) }; return pt[0] > a.x0 - 1.2 && pt[0] < a.x1 + 1.2 && pt[1] > a.y0 - 1.2 && pt[1] < a.y1 + 1.2; };
assert.ok(near(s1, stove), `у плиты: ${s1}`);
assert.ok(box.length);
const living = Doll.roomState('living');
const sofa = living.furn.find(p => p.t === 'sofa');
assert.ok(sofa, 'в гостиной есть диван');
const s2 = Doll.stageSpot(living, 'на диване', 'sit', []);
assert.ok(s2[2] > 0, 'сидит — на подушках, не на полу');
assert.ok(near(s2, sofa));
const s3 = Doll.stageSpot(living, 'на диване', 'sit', [s2]);
assert.ok(Math.hypot(s3[0] - s2[0], s3[1] - s2[1]) >= 0.9, 'второй на диване — рядом, не в том же месте');
const win = living.furn.find(p => p.t === 'window');
if (win) { const s4 = Doll.stageSpot(living, 'у окна', 'stand', []); assert.ok(s4 && s4[2] === 0); }
assert.equal(Doll.stageSpot(living, 'посреди комнаты', 'stand', []), null, 'не нашли мебель — свободное место, как раньше');

// 6. сцена в гостиной: фишка Баки с подписью «сидит на диване»
loc = 'Дом над лавкой Марко · Гостиная';
stage = { 'Баки': { at: 'на диване', pose: 'sit' } };
const html = Doll.sceneHtml(D.roomById('living'));
assert.match(html, /dl-pp up pose-sit/);
assert.match(html, /сидит на диване/);
stage = {};
const html2 = Doll.sceneHtml(D.roomById('living'));
assert.doesNotMatch(html2, /pose-sit/);
assert.match(html2, /dl-pp/);

console.log('дом 0.6 · для карты Life: все проверки прошли');
