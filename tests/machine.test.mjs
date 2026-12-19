// 0.8 — хэд-машина: виды про характер, модель по виду (свой профиль, Грок Будуара для 18+), люди не из чата,
// время (вечные / эпоха), «В Шкаф». node tests/machine.test.mjs
import assert from 'node:assert/strict';

const sent = [];
let profReply = null;
const ctx = {
    chat: [], chatMetadata: {}, name1: 'Hedy Barlow',
    extensionSettings: {
        buduar: { model18: 'Grok direct', model18Name: 'x-ai/grok-4' },
        connectionManager: { profiles: [{ id: 'p1', name: 'Grok direct' }, { id: 'p2', name: 'Opus 5.5' }, { id: 'p3', name: 'Fable' }] },
    },
    ConnectionManagerRequestService: { sendRequest: async (id, msgs, tokens, o, override) => { sent.push({ id, msgs, tokens, override }); return { content: JSON.stringify(profReply) }; } },
    saveMetadataDebounced() {}, saveSettingsDebounced() {},
};
globalThis.SillyTavern = { getContext: () => ctx };
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
let deepAsked = null;
let deepReply = null;
const about = [];
const api = {
    worldState: () => ({ timestamp: { story_date: '21.12.2024', story_time: '21:10' }, scene: { location: 'квартира' } }),
    parseDate: (s) => { const m = String(s).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; },
    canonName: (n) => String(n || '').trim(), sameName: (a, b) => norm(a) === norm(b), shortName: (n) => String(n).split(' ')[0],
    groupMembers: () => ['Bucky Barnes', 'Тони Старк'], chatMeta: () => (ctx.chatMetadata.life ||= {}), saveMeta() {}, updatePrompt() {}, hasChat: () => true,
    lore: { card: (n) => (n === 'Bucky Barnes' ? 'Баки: читает про полярников.' : ''), core: () => '', about: async (n, o) => { about.push({ n, o }); return n === 'Natasha Romanoff' ? '### Наташа & Хеди\nсёстры без названия, говорят по-русски' : ''; } },
    tastes: () => [],
    askFillJson: async (msgs, tokens, o, story) => { deepAsked = { msgs, story, o }; return JSON.parse(JSON.stringify(deepReply)); },
    askDeepJson: async (msgs, tokens, o) => { deepAsked = { msgs, o }; return JSON.parse(JSON.stringify(deepReply)); },
    extractJson: (t) => JSON.parse(t),
};
// Шкаф и ядро — заглушки
const kept = [];
globalThis.Shkaf = { keep: (h) => { kept.push(h); return { id: `s${kept.length}` }; }, eras: async () => [{ id: '2018', label: 'Скачок', from: '2018-05', to: '2023-10' }, { id: '2024', label: 'Свадьба', from: '2024-11-19', to: '' }] };
globalThis.window = { SacredTimeline: {
    context: () => ({ era: { id: '2024' } }),
    registry: async () => ({ entries: { 1: { gc: { type: 'identity', name: 'Наташа Романофф', aliases: ['Natasha Romanoff', 'Наташа'], slices: [{ label: 'Скачок: держит остатки Мстителей', from: '2018-05', to: '2023-10' }, { label: 'в бегах', from: '2016-05', to: '2018-04' }] } }, 2: { gc: { type: 'identity', name: 'Локи', aliases: ['Loki'] } } } }),
} };

const C = await import('../core.js');
const D = await import('../data.js');
C.setApi(api);

// 1. модель по виду: по умолчанию — как раньше, 18+ — Грок Будуара, своё — из ⚙
assert.deepEqual(C.modelFor('char'), { by: 'deep', name: '' });
assert.equal(C.modelFor('spicy').by, 'Grok direct', '18+ — профиль Грока из Будуара');
C.setModelFor('char', 'Opus 5.5', '');
assert.equal(C.modelFor('char').by, 'Opus 5.5');
C.setModelFor('voice', 'нет-такого');
assert.equal(C.modelFor('voice').by, 'deep', 'пропавший профиль — как раньше');
assert.match(C.modelLabel(C.modelFor('spicy')), /Grok direct · x-ai\/grok-4/);

// 2. характер про Наташу (её нет в чате) — профилем Опуса, с её лорбуком, временем Скачка
profReply = { items: [
    { who: ['Natasha Romanoff'], t: 'Наташа считает людей, входя в комнату.', time: 'era', pic: 'Natasha counting people' },
    { who: ['Natasha Romanoff'], t: 'Наташа грызёт мороженое зубами.', time: 'always', pic: 'Natasha with ice cream' },
] };
const b = await C.genHc({ who: ['Natasha Romanoff'], kind: 'char', era: '2018' });
assert.equal(sent.at(-1).id, 'p2', 'ушло в Опус');
const sys = sent.at(-1).msgs[0].content;
const usr = sent.at(-1).msgs[1].content;
assert.match(sys, /про характер/);
assert.match(usr, /эпоха «Скачок»/);
assert.match(usr, /Скачок: держит остатки Мстителей/, 'кто она в это время — из Реестра');
assert.doesNotMatch(usr, /в бегах/, 'облик чужих лет не подмешан');
assert.match(usr, /сёстры без названия/, 'лорбук того, кого нет в чате');
assert.ok(about.some(x => x.n === 'Natasha Romanoff' && x.o.all), 'лорбуки — сквозь эпохи');
assert.equal(b.items.length, 2);
assert.equal(b.items[0].era, '2018');
assert.equal(b.items[1].ever, true, 'модель сказала «всегда» — вечный');
assert.equal(C.inCast(b.items[0]), false, 'Наташи нет в чате — на холодильник нельзя');

// 3. «В Шкаф»: вечный — always, эпохи — [2018]
C.toShkaf(b.items[1]);
assert.equal(kept.at(-1).time.mode, 'always');
assert.deepEqual(kept.at(-1).eras, []);
C.toShkaf(b.items[0]);
assert.equal(kept.at(-1).time, null, 'время доразложит умная модель Шкафа');
assert.deepEqual(kept.at(-1).eras, ['2018']);
assert.equal(kept.at(-1).sec, 'char');
assert.equal(kept.at(-1).src, 'dom');
assert.equal(b.items[0].shk, 's2');

// 4. 18+ — Грок, без картинки, kind/kname, nsfw
profReply = { items: [{ who: ['Bucky Barnes'], t: 'Баки в постели…', kind: 'kink', kname: 'медленно', time: 'always' }] };
const b18 = await C.genHc({ who: ['Bucky Barnes'], kind: 'spicy', ever: true });
assert.equal(sent.at(-1).id, 'p1');
assert.deepEqual(sent.at(-1).override, { model: 'x-ai/grok-4' });
assert.match(sent.at(-1).msgs[0].content, /18\+/);
assert.equal(b18.items[0].nsfw, true);
assert.equal(b18.items[0].pic, '');
C.toShkaf(b18.items[0]);
assert.equal(kept.at(-1).nsfw, true);
assert.equal(kept.at(-1).kind, 'kink');
assert.equal(kept.at(-1).kname, 'медленно');

// 5. уют — как раньше (умная модель Life со сводом), батч помнит модель
deepReply = { items: [{ who: ['Hedy Barlow', 'Bucky Barnes'], vibe: 'cute', t: 'Баки греет ей руки.', pic: 'x' }, { who: ['Bucky Barnes'], vibe: 'home', t: 'Баки варит кофе по рецепту.', pic: 'y' }] };
const bc = await C.genHc({ who: ['Hedy Barlow', 'Bucky Barnes'], vibes: ['cute'] });
assert.ok(deepAsked.story, 'уют — со сводом истории');
assert.equal(bc.by, 'умная модель Life');
assert.equal(C.inCast(bc.items[0]), true);

// 6. люди: чат + Реестр
const all = await C.allPeople();
assert.ok(all.includes('Bucky Barnes') && all.includes('Наташа Романофф') && all.includes('Локи'));
// 7. профиль пропал из ⚙ на ходу — внятная ошибка, а не тишина
ctx.extensionSettings.connectionManager.profiles = ctx.extensionSettings.connectionManager.profiles.filter(p => p.name !== 'Opus 5.5');
C.cfg().models.char = { by: 'Opus 5.5', name: '' };
assert.equal(C.modelFor('char').by, 'deep');
assert.equal(D.KINDS2.length, 7);
console.log('machine.test: ok');
