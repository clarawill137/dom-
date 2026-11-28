// 0.7 — тайники из Ангара в комнатах Дома: замочки в домике у той мебели, что в названии тайника.
import assert from 'node:assert/strict';

const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveMetadataDebounced() {}, saveSettingsDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
const api = {
    worldState: () => ({ timestamp: { story_date: '21.11.2024', story_time: '23:10' }, scene: { location: 'Дом над лавкой Марко · Кухня', characters_present: [] } }),
    parseDate: (s) => { const m = String(s).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; },
    canonName: (n) => String(n || '').trim(), sameName: (a, b) => norm(a) === norm(b), shortName: (n) => String(n).split(' ')[0],
    chatMeta: () => (ctx.chatMetadata.life ||= {}), saveMeta() {}, updatePrompt() {}, hasChat: () => true, avatarUrl: () => '',
};
const C = await import('../core.js');
const D = await import('../data.js');
const Doll = await import('../doll.js');
C.setApi(api);

const living = D.roomById('living');
const s = Doll.roomState('living');
// без Ангара — замочков нет
assert.deepEqual(Doll.stashMarks(living, s), []);
let stashes = [];
globalThis.Angar = { stashesIn: (room) => (room === 'living' ? stashes : []) };
assert.deepEqual(Doll.stashMarks(living, s), [], 'тайников нет — замочков нет');
stashes = [
    { id: 's1', spot: 'под подушкой дивана', items: [{ id: 'g', name: 'Глок 19', kind: 'pistol', owner: 'Баки' }] },
    { id: 's2', spot: 'в банке с печеньем', items: [{ id: 'z', name: 'Шокер в банке с печеньем', kind: 'nonlethal', owner: 'Хеди', homemade: true }, { id: 'k', name: 'Нож', kind: 'knife', owner: 'Хеди' }] },
    { id: 's3', spot: 'за решёткой вентиляции', items: [] },
];
const marks = Doll.stashMarks(living, s);
assert.equal(marks.length, 2, 'пустой тайник замочка не даёт');
assert.match(marks[0], /data-dm="stashSheet" data-v="living"/);
assert.match(marks[0], /под подушкой дивана: Глок 19 — Баки/);
assert.match(marks[1], /<b>2<\/b>/);
// замочек «под подушкой дивана» — у дивана (тот же расчёт, что у Мизансцены)
const sofaPt = Doll.stageSpot(s, 'под подушкой дивана', 'sit', []);
assert.ok(sofaPt && sofaPt[2] > 0, 'на подушках дивана');
// в сцене домика — замочки есть, выключатель их прячет
const html = Doll.sceneHtml(living);
assert.match(html, /dl-lock/);
Doll.handlers({ render() {} }).dlStash();
assert.doesNotMatch(Doll.sceneHtml(living), /dl-lock/);
Doll.handlers({ render() {} }).dlStash();
assert.ok(Doll.stashOn());
console.log('дом 0.7 · тайники: все проверки прошли');
