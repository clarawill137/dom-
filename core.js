// ✦ Дом — ядро: настройки и данные чата, время истории, люди, хэды (общая полка с Life), хэд-машина,
// картинки (полароиды хэдов и комнаты), лор комнат.
//
// Хэды живут там же, где хедканоны Life (chat_metadata.life.pair.hc): что ты оставила на холодильнике, Life
// подмешивает модели по два-три к месту — как и написанные руками. Дом добавляет к записи картинку (img) и метку (src).

import * as D from './data.js';
import * as H from './homes.js';

export let A = null;
export function setApi(a) { A = a; }

const ctx = () => SillyTavern.getContext();
export const MODULE = 'dom';
export const VERSION = '0.8.2';

// ───────────── мелочи ─────────────

export const uid = () => Math.random().toString(36).slice(2, 8);
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const norm = (v) => String(v ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"“”„'`]/g, '').replace(/\s+/g, ' ').trim();
export const cut = (t, n) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
export const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
export const arr = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
export const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
export const d20 = () => 1 + Math.floor(Math.random() * 20);
/** 2024-11-21 → 21.11.2024 (short — 21.11.24). */
export const dmy = (iso, short = false) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${short ? m[1].slice(2) : m[1]}` : String(iso || ''); };
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const pad = (n) => String(n).padStart(2, '0');
export function plain(t) { return String(t || '').replace(/<(horae\w*|details|think|thinking|style|script|compass|matrix|preg)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/[*_~`#|]/g, '').replace(/\s+/g, ' ').trim(); }

/** Пока Дом открыт, тосты таверны прячутся под ним — показываю свои внутри окна. */
export function toast(kind, msg, title = '✦ Дом', opts = {}) {
    const app = document.getElementById('dm-dialog')?.open && document.getElementById('dm-app');
    if (app) {
        const el = document.createElement('div');
        el.className = `dm-toast ${kind}`;
        el.innerHTML = String(msg);
        app.append(el);
        requestAnimationFrame(() => el.classList.add('on'));
        setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 300); }, opts.timeOut || 3400);
        return;
    }
    try { window.toastr?.[kind]?.(msg, title, { timeOut: 4500, ...opts }); } catch { /* */ }
}

// ───────────── настройки и данные чата ─────────────

const DEF = {
    on: true,
    autoDraw: true,      // хэды и вещи рисуются сразу, как только появились
    model: 'deep',       // deep — умная модель Life (со сводом истории); chron — модель Летописца
    chron: true,         // Летописец замечает новое в доме, записки и счастливые моменты
    prompt: 'auto',      // auto — уютные детали модели, когда сцена дома; always; off
    season: 'auto',      // сезонный декор в кукольном домике: auto — сам по дате; off
    // 0.8: модель хэд-машины — своя у каждого вида: { cozy|char|…|spicy: { by: 'deep'|'chron'|имя профиля, name: модель внутри } }
    // пусто — как раньше (model выше), а 18+ — профиль Грока из Будуара, если он выбран
    models: {},
};
export function cfg() {
    const ext = ctx().extensionSettings;
    if (!ext[MODULE] || typeof ext[MODULE] !== 'object') ext[MODULE] = {};
    const s = ext[MODULE];
    for (const [k, v] of Object.entries(DEF)) if (s[k] === undefined) s[k] = clone(v);
    return s;
}
export const saveCfg = () => { try { ctx().saveSettingsDebounced(); } catch { /* */ } };

function blank() { return { v: 2, gen: [], rooms: {}, items: [], shots: [], sugg: [], shop: {}, nursery: {} }; }
export function M() {
    const md = ctx().chatMetadata;
    if (!md) return blank();
    if (!md.dom || typeof md.dom !== 'object') md.dom = blank();
    const m = md.dom;
    for (const k of ['gen', 'items', 'shots', 'sugg']) if (!Array.isArray(m[k])) m[k] = [];
    for (const k of ['rooms', 'shop', 'nursery', 'doll']) if (!m[k] || typeof m[k] !== 'object' || Array.isArray(m[k])) m[k] = {};
    return m;
}
export const hasChat = () => { try { return A?.hasChat ? A.hasChat() : !!ctx().chatMetadata; } catch { return false; } };
export function save() { try { ctx().saveMetadataDebounced?.(); } catch { /* */ } }
export function touch() { save(); }

// ───────────── время истории ─────────────

export function clock() {
    let st = {};
    try { st = A?.worldState?.() || {}; } catch { /* */ }
    const date = String(st.timestamp?.story_date || '');
    const time = String(st.timestamp?.story_time || '');
    let d = null;
    try { d = A?.parseDate?.(date) || null; } catch { /* */ }
    if (d && isNaN(d)) d = null;
    return { d, date, time, loc: String(st.scene?.location || ''), day: d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '' };
}
function timelineDay() {
    try {
        const cx = window.SacredTimeline?.context?.();
        if (!cx?.explicit) return null;
        const d = String(cx.date || cx.era?.from || '');
        if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
        if (/^\d{4}-\d{2}$/.test(d)) return `${d}-15`;
        if (/^\d{4}$/.test(d)) return `${d}-06-15`;
    } catch { /* */ }
    return null;
}
export const storyDay = () => timelineDay() || clock().day || '';
export function storyYear() { const d = storyDay(); return d ? Number(d.slice(0, 4)) : 2024; }
/** Картинки комнат — свои у каждой эпохи дома. */
export const eraKey = () => { const y = storyYear(); return y < 1950 ? '40s' : String(y); };
// ───────────── дом эпохи: ядро «Священный таймлайн», без него — дата истории ─────────────

/** Эпоха дома: id эпохи из ядра (если у неё есть свой дом), иначе по дате истории (границы Реестра). */
export function homeId() {
    try { const id = String(window.SacredTimeline?.context?.()?.era?.id || ''); if (D.HOMES[id]) return id; } catch { /* */ }
    return H.homeByDate(storyDay());
}
/** Где живут сейчас (у 2017 и 2018 два места): выбранное руками в этом чате, иначе по дате. */
export function siteId() {
    const h = D.HOMES[homeId()];
    if (!h?.sites) return '';
    const own = M().site?.[h.id];
    if (own && h.sites.some(x => x.id === own)) return own;
    return (h.siteAuto ? h.siteAuto(storyDay()) : '') || h.sites[0].id;
}
export function setSite(id) { const h = D.home(); if (!h.sites) return; const m = M(); if (!m.site || typeof m.site !== 'object') m.site = {}; if (id) m.site[h.id] = id; else delete m.site[h.id]; touch(); try { A?.updatePrompt?.(); } catch { /* */ } }
export const siteManual = () => !!M().site?.[D.home().id];
D.setHome(homeId, siteId);
/** Строка модели: где они живут в этой эпохе. */
export function homeLine() {
    const h = D.home(); const st = D.site();
    return `Дом в эту эпоху: ${h.line}${st ? `; сейчас живут: ${st.name}` : ''}.`;
}
/** Чей это дом — для картинок комнат. */
export const whoseHome = () => D.site()?.whose || D.home().whose || 'in the home of Hedy and Bucky';

// ───────────── 0.6: дом для карты Life ─────────────
// Дом отвечает за то, что внутри дома, Life — за мир вокруг. Life берёт отсюда дом эпохи (как он зовётся на карте),
// этажи и комнаты (они становятся местами Life), вещи и картинки комнат; Дом берёт у Life, кто где стоит (Мизансцена).

const partsOf = (loc) => String(loc || '').split(/\s*[·・›>]\s*/).map(x => x.trim()).filter(Boolean);
/** Дом этой эпохи для Life: где живут сейчас, как зовётся на карте, этажи сверху вниз и комнаты (без табличек фасада). */
export function homeInfo() {
    const h = D.home();
    const st = D.site();
    const floors = D.floors().map(f => ({ id: f.id, n: f.n || '', name: f.name, short: f.short || '', ico: f.ico || '', rooms: (f.rooms || []).filter(id => D.roomById(id)) })).filter(f => f.rooms.length);
    const rooms = D.roomsHere().map(r => ({ id: r.id, name: r.name, ico: r.ico || '', re: r.re || null, link: r.link || '', self: !!r.self, floor: D.floorOf(r.id)?.id || '' }));
    return { id: h.id, name: h.name, place: st?.place || h.place || h.name, sub: h.sub || '', re: h.re || null, site: st ? { id: st.id, name: st.name } : null, floors, rooms };
}
/** Комната этого дома по месту Horae («Квартира · Кухня», «Кухня»): по последней части, потом по всей строке. */
export function roomOfLoc(loc) {
    const ps = partsOf(loc);
    if (!ps.length) return null;
    const leaf = ps[ps.length - 1];
    const rs = D.roomsHere();
    return rs.find(r => r.re?.test(leaf)) || (ps.length > 1 ? rs.find(r => r.re?.test(ps.slice(1).join(' '))) : null) || null;
}
/** Место Horae — про этот дом? Если Life знает дом эпохи — спросить его; иначе — по приметам дома. */
export function inHomeLoc(loc) {
    try { if (typeof A?.map?.inHome === 'function') return !!A.map.inHome(loc); } catch { /* */ }
    return !!D.home().re?.test(String(loc || ''));
}
/** Вещи из истории (Horae), которые лежат в этой комнате: { name, icon, loc, desc }. */
export function storyItemsIn(room) {
    let items = {};
    try { items = A?.worldState?.()?.items || {}; } catch { /* */ }
    const out = [];
    for (const [name, it] of Object.entries(items)) {
        const loc = String(it?.location || '');
        if (!loc || it?.holder || !inHomeLoc(loc)) continue;
        if (roomOfLoc(loc)?.id !== room.id) continue;
        out.push({ name, icon: str(it?.icon), loc, desc: cut(str(it?.description), 120) });
    }
    return out.slice(0, 24);
}
/** Мизансцена Life: где человек в сцене — { at: «у окна», pose: stand|sit|lie|… } или null. */
export function stageOf(name) {
    try { const x = A?.stagePos?.(name); return x && x.at ? x : null; } catch { return null; }
}

export function eraLine() {
    const k = clock();
    const y = storyYear();
    return `Дата истории: ${[k.date || storyDay(), k.time].filter(Boolean).join(', ') || `${y} год`}${k.loc ? `, место: ${k.loc}` : ''}. Эпоха: ${y < 1950 ? '1940-е (война, С.Н.Р.) — никаких современных вещей' : `${y} год`}.`;
}

// ───────────── люди ─────────────

export const canon = (n) => { try { return A?.canonName?.(n) || String(n || '').trim(); } catch { return String(n || '').trim(); } };
export const same = (a, b) => { if (!a || !b) return false; try { return A?.sameName ? A.sameName(a, b) : norm(a) === norm(b); } catch { return norm(a) === norm(b); } };
export const short = (n) => { try { return A?.shortName?.(canon(n)) || canon(n); } catch { return canon(n); } };
export const userName = () => canon(ctx().name1 || 'Хеди');
/** Свои: персона и участники группы. */
export function cast() {
    const out = [];
    const add = (n) => { n = canon(n); if (n && !out.some(x => same(x, n))) out.push(n); };
    add(ctx().name1);
    try { (A?.groupMembers?.() || []).forEach(add); } catch { /* */ }
    return out;
}
/** Пара по умолчанию: она и Баки (или первый из группы). */
export function defaultWho() {
    const c = cast();
    const me = userName();
    const him = c.find(n => !same(n, me) && /баки|bucky|барнс|barnes/i.test(n)) || c.find(n => !same(n, me));
    return [me, him].filter(Boolean);
}
export const avatarUrl = (n) => { try { return A?.avatarUrl?.(n, true) || ''; } catch { return ''; } };

// ───────────── хэды: общая полка с Life ─────────────

/** Хедканоны Life (chat_metadata.life.pair). Та же полка: Life подмешивает их модели. */
function lifePair() {
    const cm = A?.chatMeta?.();
    if (!cm || typeof cm !== 'object') return null;
    if (!cm.pair || typeof cm.pair !== 'object') cm.pair = {};
    const p = cm.pair;
    if (!p.pairs || typeof p.pairs !== 'object') p.pairs = {};
    if (!Array.isArray(p.hc)) p.hc = [];
    if (!Number.isFinite(p.seq)) p.seq = 0;
    return p;
}
const lifeSave = () => { try { A?.saveMeta?.(); } catch { /* */ } try { A?.updatePrompt?.(); } catch { /* */ } save(); };
export function hcList() { return lifePair()?.hc || []; }
export const hcById = (id) => hcList().find(h => h.id === id) || null;
/** Оставить хэд: на холодильник и в хедканоны Life. */
export function keep(card) {
    const p = lifePair();
    if (!p) throw new Error('Хедканоны живут в Life, а его нет');
    if (card.kept && p.hc.some(h => h.id === card.kept)) return hcById(card.kept);
    const h = { id: `h${++p.seq}`, who: arr(card.who).map(canon).filter(Boolean), t: cut(str(card.t), 300), img: str(card.img), src: 'dom', vibe: str(card.vibe), at: storyDay() || '' };
    if (!h.who.length) h.who = defaultWho();
    p.hc.push(h);
    card.kept = h.id;
    lifeSave();
    return h;
}
export function setHcImg(id, img) { const h = hcById(id); if (h) { h.img = img; lifeSave(); } }
export function toggleHc(id) { const h = hcById(id); if (h) { h.off = !h.off; lifeSave(); } return h; }
export function delHc(id) {
    const p = lifePair(); if (!p) return;
    p.hc = p.hc.filter(h => h.id !== id);
    for (const b of M().gen) for (const c of b.items) if (c.kept === id) c.kept = '';
    lifeSave();
}

// ───────────── заделы: что модели трогать нельзя ─────────────

/** «Не знает никто» из Узнавания Life, которое ещё не случилось, — её заделы на будущее. */
export function hiddenPlans() {
    try {
        const list = arr(A?.chatMeta?.()?.johari?.list);
        return list.filter(x => x && !x.off && x.kind === 'unknown' && num(x.step) < 1)
            .map(x => `${short(x.who)}: ${[str(x.when), str(x.t)].filter(Boolean).join(' — ')}`).slice(0, 12);
    } catch { return []; }
}
/** Записи книги, которые видно из этой эпохи (ядро «Священный таймлайн»: книги чужих эпох и будущее по дате — мимо). */
async function seen(book, data) {
    const list = Object.values(data?.entries || {});
    try { const v = window.SacredTimeline?.visible; return typeof v === 'function' ? await v(list, book) : list; } catch { return list; }
}
const eraTag = () => { try { const x = window.SacredTimeline?.context?.(); return `${x?.era?.id || ''}|${x?.date || ''}`; } catch { return ''; } };
let planMemo = { at: 0, era: '', v: { titles: [], re: null } };
/** Записи лорбуков «Задел: …» — их ключи (плейстейшн, приставк, видеоигр…) не пускают хэд на холодильник. */
export async function planKeys() {
    if (Date.now() - planMemo.at < 60000 && planMemo.era === eraTag()) return planMemo.v;
    const titles = [];
    const keys = [];
    try {
        const wi = await import('/scripts/world-info.js');
        for (const b of [...(wi.world_names || [])]) {
            let data = null;
            try { data = await (ctx().loadWorldInfo ? ctx().loadWorldInfo(b) : wi.loadWorldInfo(b)); } catch { continue; }
            for (const e of await seen(b, data)) {
                if (!e || e.disable || !/задел/i.test(String(e.comment || ''))) continue;
                titles.push(cut(str(e.comment), 80));
                for (const k of arr(e.key)) { const s = str(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (s.length >= 3) keys.push(s); }
            }
        }
    } catch { /* без лорбуков */ }
    planMemo = { at: Date.now(), era: eraTag(), v: { titles: titles.slice(0, 12), re: keys.length ? new RegExp(keys.join('|'), 'i') : null } };
    return planMemo.v;
}
export function _setPlanKeys(v) { planMemo = { at: Date.now(), era: eraTag(), v }; }

// ───────────── умная модель ─────────────

const chatNow = () => { try { const c = ctx(); return String(c.getCurrentChatId?.() || c.chatId || ''); } catch { return ''; } };
/** Пока модель думала, открыли другой чат — чужой ответ сюда не пишем (раньше вещи одной истории ложились в другую). */
async function stay(p) {
    const was = chatNow();
    const r = await p;
    if (chatNow() !== was) throw new Error('Пока модель думала, открылся другой чат — сюда не записала. Вернись и нажми ещё раз');
    return r;
}
const askJson = (...a) => stay(askJsonRaw(...a));
async function askJsonRaw(system, user, tokens, what, check, story = null, by = null) {
    const msgs = [{ role: 'system', content: system }, { role: 'user', content: user }];
    const o = { what: `Дом: ${what}`, check };
    const model = by?.by || cfg().model;
    // 0.8: профиль подключения (Грок, Фабл, Опус…) — напрямую, со своей моделью внутри
    if (model && model !== 'deep' && model !== 'chron') return askProfileJson(model, by?.name || '', msgs, tokens, o);
    if (story && A?.askFillJson && model === 'deep') return A.askFillJson(msgs, tokens, o, story);
    if (model === 'deep' && A?.askDeepJson) return A.askDeepJson(msgs, tokens, o);
    if (A?.askJson) return A.askJson(msgs, tokens, o);
    throw new Error('Нужен Life: Дом говорит через его модели (Мир → ⚙)');
}

// ───────────── 0.8: модель по виду хэда ─────────────

export const profiles = () => { try { return ctx().extensionSettings?.connectionManager?.profiles || []; } catch { return []; } };
const findProfile = (name) => (name ? profiles().find(x => x.name === name) || profiles().find(x => x.id === name) : null);
/** Профиль Грока из Будуара (её «Модель 18+»), если выбран. */
export function grokOf() {
    try { const b = ctx().extensionSettings?.buduar; if (b?.model18 && findProfile(b.model18)) return { by: b.model18, name: String(b.model18Name || ''), from: 'buduar' }; } catch { /* */ }
    return null;
}
/** Чем пишет вид slot (cozy, char, habit, voice, past, work, love, spicy): своё из ⚙ → для 18+ Грок Будуара → как раньше. */
export function modelFor(slot) {
    const own = cfg().models?.[slot];
    if (own?.by && (own.by === 'deep' || own.by === 'chron' || findProfile(own.by))) return { by: own.by, name: String(own.name || '') };
    if (slot === 'spicy') { const g = grokOf(); if (g) return g; }
    return { by: cfg().model || 'deep', name: '' };
}
export function setModelFor(slot, by, name = '') {
    const s = cfg();
    if (!s.models || typeof s.models !== 'object') s.models = {};
    if (!by) delete s.models[slot];
    else s.models[slot] = { by, name: String(name || '') };
    saveCfg();
}
export const modelLabel = (m) => (m.by === 'deep' ? 'умная модель Life' : m.by === 'chron' ? 'Летописец Life' : `${m.by}${m.name ? ` · ${m.name}` : ''}`);

async function askProfileJson(profName, modelName, messages, tokens, o) {
    const p = findProfile(profName);
    if (!p) throw new Error(`Профиля «${profName}» нет — выбери модель в хэд-машине`);
    const c = ctx();
    if (!c.ConnectionManagerRequestService?.sendRequest) throw new Error('в таверне нет Connection Manager');
    const once = async (msgs, n) => {
        const ac = typeof AbortController === 'function' ? new AbortController() : null;
        let timer = null;
        try {
            const r = await Promise.race([
                c.ConnectionManagerRequestService.sendRequest(p.id, msgs, n, ac ? { signal: ac.signal } : {}, modelName ? { model: modelName } : {}),
                new Promise((_, rej) => { timer = setTimeout(() => { try { ac?.abort(); } catch { /* */ } rej(new Error(`«${p.name}» не ответил вовремя`)); }, 240000); }),
            ]);
            return String(typeof r === 'string' ? r : (r?.content ?? ''));
        } finally { clearTimeout(timer); }
    };
    const parse = (t) => { try { return A?.extractJson ? A.extractJson(t) : JSON.parse(String(t).replace(/```(?:json)?/gi, '').trim()); } catch { return null; } };
    const ok = (j) => !!j && (!o.check || !!o.check(j));
    let out = await once(messages, tokens);
    let j = parse(out);
    if (ok(j)) return j;
    const last = messages[messages.length - 1];
    out = await once([...messages.slice(0, -1), { ...last, content: `${last.content}\n\n[Прошлый ответ ${out.trim() ? 'не разобрался как JSON' : 'пустой'}. Ответь заново: строго один JSON по схеме, без пояснений и markdown.]` }], Math.min(Math.round(tokens * 1.6), 16000));
    j = parse(out);
    if (ok(j)) return j;
    throw new Error(`${o.what}: «${p.name}» ${out.trim() ? 'ответил не JSON' : 'ответил пусто (фильтр?)'}`);
}

/** Что о человеке знает Life: карточка, ядро характера, вкусы (0.8: тех, кого нет в чате, — ещё и лорбуки). */
async function aboutText(who) {
    const out = [];
    for (const n of who.slice(0, 4)) {
        const bits = [];
        try { const t = A?.lore?.card?.(n, 1400); if (str(t)) bits.push(cut(plain(t), 1400)); } catch { /* */ }
        try { const t = A?.lore?.core?.(n); if (str(t)) bits.push(`Ядро: ${cut(plain(t), 500)}`); } catch { /* */ }
        try {
            const ts = arr(A?.tastes?.(n));
            const like = ts.filter(x => x.k !== 'dislike').map(x => x.t).slice(0, 10);
            const no = ts.filter(x => x.k === 'dislike').map(x => x.t).slice(0, 6);
            if (like.length || no.length) bits.push(`Любит: ${like.join(', ') || '—'}. Не любит: ${no.join(', ') || '—'}.`);
        } catch { /* */ }
        // 0.8: человек не из этого чата (Наташа из чата 2024-го) — карточки рядом нет, берём его лорбуки сквозь эпохи
        if (!cast().some(x => same(x, n))) { try { const t = await A?.lore?.about?.(n, { all: true, max: 2600 }); if (str(t)) bits.push(cut(plain(t), 2600)); } catch { /* */ } }
        if (bits.length) out.push(`### ${n}\n${bits.join('\n')}`);
    }
    return out.join('\n\n');
}

const stems = (t) => new Set(norm(t).split(/[^a-zа-я0-9]+/i).filter(w => w.length >= 5).map(w => w.slice(0, 5)));
/** Похож ли хэд на уже записанный: больше половины значимых слов совпадают. */
export function isDup(t, pool) {
    const a = stems(t);
    if (a.size < 2) return pool.some(x => norm(x) === norm(t));
    return pool.some(x => { const b = stems(x); if (b.size < 2) return false; let k = 0; for (const w of a) if (b.has(w)) k++; return k / Math.min(a.size, b.size) > 0.55; });
}

export const SYS = `Ты — фанатка-соавтор ролевой истории God Complex (AU по MCU, по-русски) и придумываешь хэдканоны — «в моей голове это так»: маленькие правды о героях, которых нет в каноне, но в которые веришь сразу. Сейчас нужен позитив: автор отдыхает от драмы.
Правила:
— Каждый хэд — 1–2 предложения, конкретно: деталь, привычка, сценка, фраза. Не «он заботливый», а что именно он делает.
— Верны характерам, их истории и эпохе (дата ниже). Опирайся на карточки, лор и свод истории; не противоречь канону автора.
— Без драмы: никаких травм, смертей, ревности, ссор всерьёз и ангста. Психология — тёплая: что смягчилось, чему учатся, как любят.
— Новое: не повторяй записанные хэды и не пересказывай известное из лора.
— Заделы автора (список ниже) не трогать даже намёком — это её сюрпризы.
— К каждому — pic: один кадр для картинки по-английски (кто, что делает, где, свет, настроение; без текста на картинке).
Ответ — только JSON: {"items":[{"who":["имя"],"vibe":"cute|home|fun|pair|soul|odd|gold","t":"хэд по-русски","pic":"one-frame scene in English"}]}`;

export const SYS_CHAR = `Ты — фанатка-соавтор ролевой истории God Complex (AU по MCU, по-русски) и придумываешь хэдканоны — «в моей голове это так»: маленькие правды о героях, которых нет в каноне, но в которые веришь сразу. Сейчас — про характер: глубоко, точно, узнаваемо.
Правила:
— Каждый хэд — 1–3 предложения, конкретно: поступок, привычка, деталь, фраза, сценка. Не «она недоверчивая», а что именно она делает и почему это видно.
— Верны канону MCU, лору автора (карточки, лорбуки, свод истории) и времени (ниже). Не противоречь канону автора и не меняй прошлое.
— Можно глубину и тени характера, но без смакования травм и без новых трагедий, которых нет в лоре.
— Новое: не повторяй записанные хэды и не пересказывай известное из лора.
— Заделы автора (список ниже) не трогать даже намёком.
— {{user}} — это персона автора (Хеди); пиши «{{user}}», если хэд про неё.
— К каждому — pic: один кадр для картинки по-английски (кто, что делает, где, свет, настроение; без текста на картинке).
Ответ — только JSON: {"items":[{"who":["имя"],"t":"хэд по-русски","time":"always|era","pic":"one-frame scene in English"}]}
time: always — правда во все годы (черта, вкус, манера); era — правда именно для этого времени.`;

export const SYS_18 = `Ты — соавтор взрослой (18+) литературной ролевой God Complex (AU по MCU, по-русски). Придумай откровенные хэдканоны о близости героев: что их заводит, какие они в постели, что после, как говорят в постели. Все — взрослые, всё — по согласию.
Правила:
— Каждый хэд — 1–3 предложения, конкретно и по характеру: этот человек, его прошлое и тело (не шаблон из порно).
— Верны канону автора и времени (ниже); границы и триггеры героев (если есть в лоре) уважай.
— Новое: не повторяй записанное.
— kind: kink (что заводит) | limit (чего нельзя) | after (что после) | words (как говорит) | other; kname — 2–5 слов.
Ответ — только JSON: {"items":[{"who":["имя"],"t":"хэд по-русски","kind":"kink","kname":"","time":"always|era"}]}`;

/** 0.8: все, о ком можно крутить хэды: люди чата, люди Реестра ядра, люди из Шкафа. */
export async function allPeople() {
    const out = [...cast()];
    const add = (n) => { n = canon(n); if (n && !out.some(x => same(x, n))) out.push(n); };
    try {
        const reg = await window.SacredTimeline?.registry?.();
        for (const e of Object.values(reg?.entries || {})) { const g = e?.gc; if (g?.type === 'identity' && g.name && !g.minor) add(g.name); }
    } catch { /* */ }
    return out;
}
/** 0.8: эпохи ядра для «когда» (или пусто). */
export async function erasList() {
    try { if (globalThis.Shkaf?.eras) { const l = await globalThis.Shkaf.eras(); if (l?.length) return l; } } catch { /* */ }
    try { const ch = await window.SacredTimeline?.chronograph?.(); return (ch?.eras || []).map(e => ({ id: String(e.id), label: e.label || String(e.id), from: e.from || '', to: e.to || '' })); } catch { return []; }
}
export const eraNowId = () => { try { return String(window.SacredTimeline?.context?.()?.era?.id || ''); } catch { return ''; } };

/** Хэд-машина: настроения — по одному на хэд (кубик или выбранное), who — про кого. 0.8: kind — вид про характер
 *  (char, habit, voice, past, work, love, spicy), когда — era (id эпохи) или ever (вечные). */
export async function genHc({ who = [], vibes = [], ask = '', rolls = [], kind = '', era = null, ever = false } = {}) {
    who = arr(who).map(canon).filter(Boolean);
    if (!who.length) who = defaultWho();
    const K = D.kind2ById(kind);
    if (K) return genKindHc({ who, K, ask, era, ever });
    const n = D.BATCH;
    const vb = Array.from({ length: n }, (_, k) => (D.VIBES.some(v => v.id === vibes[k]) ? vibes[k] : vibes[0] && D.VIBES.some(v => v.id === vibes[0]) ? vibes[0] : 'cute'));
    const have = hcList().map(h => h.t);
    const offered = M().gen.slice(0, 3).flatMap(b => b.items.map(c => c.t));
    const plans = hiddenPlans();
    const pk = await planKeys();
    const usr = [
        eraLine(),
        homeLine(),
        `Про кого: ${who.join(', ')}${who.length > 1 ? ' — смешай: про каждого отдельно и про них вместе' : ''}.`,
        `Нужно ${n} хэда, по одному на настроение: ${vb.map((v, k) => `${k + 1}) ${D.vibeById(v).name} — ${D.vibeById(v).ask}`).join('; ')}.`,
        str(ask) ? `О чём (просьба автора): ${cut(str(ask), 200)}.` : '',
        have.length ? `Уже записаны (не повторяй и не перефразируй): ${have.slice(-40).map(t => cut(t, 120)).join(' | ')}` : '',
        offered.length ? `Уже предлагала недавно (тоже не повторяй): ${offered.slice(0, 16).map(t => cut(t, 90)).join(' | ')}` : '',
        [...plans, ...pk.titles].length ? `Заделы автора — НЕ трогать даже намёком: ${[...plans, ...pk.titles].join('; ')}` : '',
        `## О них\n${(await aboutText(who)) || 'карточек не нашлось — опирайся на свод истории и канон'}`,
    ].filter(Boolean).join('\n');
    const j = await askJson(SYS, usr, 2600, 'хэды', (x) => Array.isArray(x?.items) && x.items.length, { who, pairs: true, world: false }, modelFor('cozy'));
    const pool = [...have, ...offered];
    const items = [];
    arr(j.items).forEach((x, k) => {
        const t = cut(str(x?.t), 320);
        if (!t || isDup(t, [...pool, ...items.map(c => c.t)])) return;
        if (pk.re && (pk.re.test(t) || pk.re.test(str(x?.pic)))) return;
        const w = arr(x?.who).map(y => canon(str(y))).filter(y => y && [...cast(), ...who].some(p => same(p, y)));
        items.push({ id: uid(), who: w.length ? w : who.slice(0, 2), vibe: D.VIBES.some(v => v.id === x?.vibe) ? x.vibe : vb[k] || 'cute', t, pic: cut(str(x?.pic), 700), img: '', kept: '' });
    });
    if (!items.length) throw new Error('Модель повторилась или задела заделы — крутани ещё раз');
    const batch = { id: uid(), at: storyDay() || '', ts: Date.now(), who, rolls: arr(rolls).slice(0, n), vibes: vb, ask: cut(str(ask), 200), items: items.slice(0, n + 1), by: modelLabel(modelFor('cozy')) };
    const m = M();
    m.gen.unshift(batch);
    m.gen = m.gen.slice(0, 6);
    touch();
    return batch;
}
/** Время для хэдов: «вечные» или эпоха (по умолчанию — эпоха чата). */
async function whenLine(era, ever, who) {
    if (ever) return 'Время: вечные черты — правда во все годы жизни этих людей (не привязывай к событиям, датам, рукам, Камням, бракам).';
    const list = await erasList();
    const id = era || eraNowId();
    const e = list.find(x => x.id === id);
    if (!e) return eraLine();
    let slices = '';
    try {
        const reg = await window.SacredTimeline?.registry?.();
        const ids = Object.values(reg?.entries || {}).map(x => x?.gc).filter(g => g?.type === 'identity');
        const at = String(e.from || '').slice(0, 7);
        const lines = [];
        for (const n of who) {
            const g = ids.find(x => [x.name, ...(x.aliases || [])].some(a => norm(a) === norm(n) || norm(a).split(' ')[0] === norm(n).split(' ')[0]));
            const sl = (g?.slices || []).filter(x => (!x.from || String(x.from).slice(0, 7) <= String(e.to || '9999').slice(0, 7)) && (!x.to || String(x.to).slice(0, 7) >= at));
            if (sl.length) lines.push(`${short(n)}: ${sl.map(x => x.label).join('; ')}`);
        }
        if (lines.length) slices = `\nКто они в это время: ${lines.join(' | ')}`;
    } catch { /* */ }
    return `Время: эпоха «${e.label}» (${e.from || '?'} – ${e.to || 'сейчас'}). Хэды должны быть правдой именно для этого времени — их жизнь, отношения, обстоятельства тех лет.${slices}`;
}

/** 0.8: хэды про характер — по виду, своей моделью; без кубика настроений. */
async function genKindHc({ who, K, ask, era, ever }) {
    const n = D.BATCH;
    const have = [...hcList().map(h => h.t)];
    try { for (const it of globalThis.Shkaf?.items?.(who) || []) have.push(it.t); } catch { /* */ }
    const offered = M().gen.slice(0, 3).flatMap(b => b.items.map(c => c.t));
    const plans = hiddenPlans();
    const pk = await planKeys();
    const usr = [
        await whenLine(era, ever, who),
        `Про кого: ${who.join(', ')}${who.length > 1 ? ' — про каждого отдельно и про них вместе' : ''}.`,
        `Нужно ${n} хэда, вид — ${K.name}: ${K.ask}.`,
        str(ask) ? `О чём (просьба автора): ${cut(str(ask), 240)}.` : '',
        have.length ? `Уже записаны (не повторяй и не перефразируй): ${have.slice(-50).map(t => cut(t, 110)).join(' | ')}` : '',
        offered.length ? `Уже предлагала недавно (тоже не повторяй): ${offered.slice(0, 16).map(t => cut(t, 90)).join(' | ')}` : '',
        [...plans, ...pk.titles].length ? `Заделы автора — НЕ трогать даже намёком: ${[...plans, ...pk.titles].join('; ')}` : '',
        `## О них\n${(await aboutText(who)) || 'карточек не нашлось — опирайся на канон MCU и свод истории'}`,
    ].filter(Boolean).join('\n');
    const by = modelFor(K.id);
    const j = await askJson(K.nsfw ? SYS_18 : SYS_CHAR, usr, K.nsfw ? 2200 : 2600, `хэды: ${K.name}`, (x) => Array.isArray(x?.items) && x.items.length, K.nsfw || by.by !== 'deep' ? null : { who, pairs: true, world: false }, by);
    const pool = [...have, ...offered];
    const items = [];
    for (const x of arr(j.items)) {
        const t = cut(str(x?.t), 600);
        if (!t || isDup(t, [...pool, ...items.map(c => c.t)])) continue;
        if (pk.re && (pk.re.test(t) || pk.re.test(str(x?.pic)))) continue;
        const w = arr(x?.who).map(y => canon(str(y))).filter(y => y && who.some(p => same(p, y)));
        items.push({ id: uid(), who: w.length ? w : who.slice(0, 2), vibe: '', kind: K.id, sec: K.sec, nsfw: !!K.nsfw, bk: str(x?.kind), kname: cut(str(x?.kname), 40), ever: ever || str(x?.time) === 'always', era: ever ? '' : (era || eraNowId()), t, pic: K.nsfw ? '' : cut(str(x?.pic), 700), img: '', kept: '', shk: '' });
    }
    if (!items.length) throw new Error('Модель повторилась или задела заделы — крутани ещё раз');
    const batch = { id: uid(), at: storyDay() || '', ts: Date.now(), who, rolls: [], vibes: [], kind: K.id, era: ever ? '' : (era || eraNowId()), ever, ask: cut(str(ask), 240), items: items.slice(0, n + 1), by: modelLabel(by) };
    const m = M();
    m.gen.unshift(batch);
    m.gen = m.gen.slice(0, 8);
    touch();
    return batch;
}

/** 0.8: хэд в Шкаф хэдов (на все чаты, с временем: вечный, эпоха или пусть решит умная модель). */
export function toShkaf(card) {
    const S = globalThis.Shkaf;
    if (!S?.keep) throw new Error('Шкаф хэдов не стоит — хэд можно повесить только на холодильник');
    const K = D.kind2ById(card.kind);
    const time = card.ever ? { mode: 'always', why: 'хэд-машина: вечный' } : null;
    const it = S.keep({ who: card.who, t: card.t, sec: card.sec || K?.sec || (card.vibe === 'pair' ? 'you' : card.vibe === 'home' ? 'life' : card.vibe === 'soul' ? 'char' : 'small'), nsfw: !!card.nsfw, kind: card.bk || (card.nsfw ? 'kink' : ''), kname: card.kname || '', img: card.img || '', time, eras: card.ever ? [] : card.era ? [card.era] : [], src: 'dom' });
    if (!it) throw new Error('Шкаф не взял хэд');
    card.shk = it.id;
    touch();
    return it;
}
/** Все ли, о ком хэд, есть в этом чате (иначе холодильник не к месту — только Шкаф). */
export const inCast = (card) => arr(card.who).every(n => cast().some(x => same(x, n)));

export const lastBatch = () => M().gen[0] || null;
export function cardById(id) { for (const b of M().gen) { const c = b.items.find(x => x.id === id); if (c) return { b, c }; } return null; }
export function dropCard(id) { for (const b of M().gen) b.items = b.items.filter(x => x.id !== id); M().gen = M().gen.filter(b => b.items.length); touch(); }

// ───────────── картинки ─────────────

export function artStyle() {
    let s = '';
    try { s = str(A?.style?.()); } catch { /* */ }
    return s || 'semi-realistic coloured-pencil illustration with a soft watercolour wash';
}
/** Лицо для рефа: из Гардероба, иначе аватарка. */
export async function faceRef(n, max = 512) {
    const name = canon(n);
    const path = ctx().extensionSettings?.wardrobe?.faces?.[name] || avatarUrl(name);
    if (!path || !A?.refData) return null;
    try { return await A.refData(path, max); } catch { return null; }
}
export function hcPrompt(card, names) {
    const y = storyYear();
    const people = names.length ? `People in frame: ${names.map((n, i) => `${short(n)} — the person from reference image ${i + 1} (keep the face exactly)`).join('; ')}.` : '';
    return `${str(card.pic) || `Illustrate this little everyday truth about them (Russian): «${card.t}»`}
${people}
Setting: ${y < 1950 ? 'the 1940s, period-accurate clothes and interiors' : `present day, ${y}`}. A cosy, warm, candid moment; gentle light; tender, happy mood.
Style: ${artStyle()}. Square framing. No text, no letters, no captions.`;
}
/** Нарисовать хэд (карточку машины или запись с холодильника). */
export async function drawHc(card) {
    if (!A?.drawPicture) throw new Error('Рисую через Life и Гардероб, а их нет');
    const who = arr(card.who).slice(0, 3);
    const refs = [];
    const names = [];
    for (const n of who) { const r = await faceRef(n); if (r) { refs.push(r); names.push(n); } }
    const img = await A.drawPicture(hcPrompt(card, names), { aspect: '1:1', max: 900, refs, prefix: 'dom_hc', who });
    card.img = img;
    if (card.kept) setHcImg(card.kept, img);
    touch();
    return img;
}

/** Лор комнаты: записи лорбуков квартиры (по имени книги) о ней. */
export async function roomLore(room) {
    try {
        const wi = await import('/scripts/world-info.js');
        const out = [];
        let len = 0;
        let eraBooks = [];
        try { eraBooks = [...(window.SacredTimeline?.context?.()?.era?.lore || [])]; } catch { /* */ }
        const want = new Set([...(D.home().books || []), ...eraBooks]);
        for (const b of [...(wi.world_names || [])]) {
            if (!want.has(b) && !/apartment|квартир|дом(?![а-яё])|house|home/i.test(b)) continue;
            let data = null;
            try { data = await (ctx().loadWorldInfo ? ctx().loadWorldInfo(b) : wi.loadWorldInfo(b)); } catch { continue; }
            // квартира 2024-го не рисуется в комнатах сороковых: книги чужих эпох ядро отрезает
            for (const e of await seen(b, data)) {
                if (!e || e.disable || !str(e.content)) continue;
                if (!room.re.test(`${e.comment || ''} ${arr(e.key).join(' ')}`)) continue;
                const t = cut(plain(e.content), 600);
                out.push(t); len += t.length;
                if (len > 900) break;
            }
            if (len > 900) break;
        }
        return cut(out.join(' '), 900);
    } catch { return ''; }
}
export const roomImg = (id) => M().rooms[`${id}:${eraKey()}`]?.img || '';
/** Нарисовать комнату. withItems — перерисовать её же, добавив расставленные вещи (их картинки — рефами). */
export async function drawRoom(room, { withItems = false, doll = '' } = {}) {
    if (!A?.drawPicture) throw new Error('Рисую через Life и Гардероб, а их нет');
    const y = storyYear();
    const lore = await roomLore(room);
    const refs = [];
    const lines = [];
    let roomRef = false;
    if (withItems) {
        const cur = doll ? '' : roomImg(room.id);
        if (cur) { const r = await refData(cur, 1280); if (r) { refs.push(r); roomRef = true; } }
        const placed = placedIn(room.id);
        for (const it of placed.slice(0, 6)) {
            const r = refs.length < 4 && it.img ? await refData(it.img, 640) : null;
            const where = it.spot ? ` (${D.spotName(it.spot)})` : '';
            if (r) { refs.push(r); lines.push(`reference ${refs.length}: ${it.name}${where}`); }
            else lines.push(`${it.name}${it.desc ? ` — ${cut(it.desc, 80)}` : ''}${where}`);
        }
    }
    if (withItems && !lines.length && !doll) throw new Error('В комнате пока ничего не стоит — поставь вещи');
    const keep = withItems && roomRef;
    const base = keep
        ? `Keep this room exactly as in reference 1 (same layout, light and style) and add these things, each in its place (the spot is in Russian): ${lines.join('; ')}.`
        : `Interior: ${room.en} — ${whoseHome()} (${y < 1950 ? 'the 1940s, period-accurate' : D.home().id === '2024' ? `present day, ${y}` : `the year ${y}`}).${lore ? `\nDetails from the story (keep them): ${lore}` : ''}${doll ? `\nArrange the room exactly like this (the plan is in Russian; "left wall" and "right wall" are the two walls we see): ${doll}.` : ''}${lines.length ? `\nInclude these things, each in its place (the spot is in Russian): ${lines.join('; ')}.` : ''}`;
    const prompt = `${base}
Lived-in and cosy, warm light, small personal touches; no people, no text.
Style: ${artStyle()}. Wide composition.`;
    const img = await A.drawPicture(prompt, { aspect: '4:3', max: 1400, refs, prefix: 'dom_room' });
    M().rooms[`${room.id}:${eraKey()}`] = { img, at: storyDay() || '' };
    touch();
    return img;
}
export async function setRoomImg(id, img) { M().rooms[`${id}:${eraKey()}`] = { img, at: storyDay() || '' }; touch(); }
async function refData(path, max) { if (!path || !A?.refData) return null; try { return await A.refData(path, max); } catch { return null; } }
export const ref = (path, max = 1024) => refData(path, max);

// ───────────── посты: что пришло из истории, живёт, пока пост в чате ─────────────

function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
// Картинка — не история. SLAY, когда дорисует, меняет её тег (путь, loading/decoding, ролик вместо картинки, метка промта), и
// ключ, посчитанный по всему тексту, «терял» пост: записанное пропадало, хотя история та же. Ключ — по тексту без картинок;
// записи, сделанные раньше, узнаём по прежнему виду тега и перекладываем под новый ключ.
const MEDIA_RE = /<(?:img|video)\b(?:[^>"']|"[^"]*"|'[^']*')*>(?:\s*<\/video>)?/gi;
const VOL_RE = / (?:loading|decoding|preload|poster|data-iig-error)="[^"]*"| (?:controls|autoplay|loop|muted|playsinline)(?=[ >])/gi;
export const bareText = (s) => { const t = String(s || ''); return /<(?:img|video)\b/i.test(t) ? t.replace(MEDIA_RE, x => (x.length > 12000 ? x : '<media>')) : t; };
/** Ключи, под которыми этот же текст записывали до сих пор: как есть и с ещё не нарисованной картинкой. */
export function oldTexts(mes) {
    const t = String(mes || '');
    if (!/<(?:img|video)\b/i.test(t)) return [];
    const gen = t.replace(MEDIA_RE, x => x.replace(VOL_RE, '').replace(/\bsrc="[^"]*"/i, 'src="[IMG:GEN]"'));
    return [...new Set([t, gen, gen.replace(/,"pm":"[^"]*"/g, '')])];
}
const keyMemo = new WeakMap();   // хеш длинного поста дорог, а спрашивают его у всего чата
export function keyOf(m) {
    if (!m || typeof m !== 'object') return `0:${hash('')}`;
    const mes = String(m.mes || ''), sw = m.swipe_id ?? 0;
    const c = keyMemo.get(m);
    if (c && c.mes === mes && c.sw === sw) return c.key;
    const key = `${sw}:${hash(bareText(mes))}`;
    keyMemo.set(m, { mes, sw, key, old: null });
    return key;
}
/** Прежние ключи поста (до 0.8.2 считались вместе с картинками). */
function oldKeys(m) {
    const key = keyOf(m), c = m && keyMemo.get(m);
    if (!c) return [];
    c.old ||= oldTexts(c.mes).map(t => `${c.sw}:${hash(t)}`).filter(k => k !== key);
    return c.old;
}
const chat = () => ctx().chat || [];
/** Всё, что хранит ключ поста: вещи, предложения, посылки, дела, магниты… */
const withPost = () => Object.values(M()).filter(Array.isArray).flat().filter(x => x && typeof x === 'object' && typeof x.post === 'string' && x.post);
/** Записи под прежним ключом — под нынешний. */
function moveOld(c, set) {
    const lost = withPost().filter(x => !set.has(x.post));
    if (!lost.length) return;
    const map = new Map();
    for (const m of c) for (const k of oldKeys(m)) map.set(k, keyOf(m));
    let n = 0;
    for (const x of lost) { const k = map.get(x.post); if (k) { x.post = k; n++; } }
    if (n) save();
}
/** Life поправил текст поста, а пост тот же (дописан хвост, починена плашка, Реплики подменили фразу): записи остаются за ним. */
export function rekey(i, oldMes) {
    const m = chat()[i];
    if (!m) return false;
    const sw = m.swipe_id ?? 0, key = keyOf(m), was = [bareText(oldMes), String(oldMes ?? '')].map(t => `${sw}:${hash(t)}`).filter(k => k !== key);
    let n = 0;
    for (const x of withPost()) if (was.includes(x.post)) { x.post = key; n++; }
    if (n) { bump(); save(); }
    return n > 0;
}
let liveMemo = { sig: '', set: new Set() };
export function liveKeys() {
    const c = chat();
    const sig = `${c.length}|${c.at(-1)?.mes?.length || 0}|${c.at(-1)?.swipe_id ?? 0}`;
    if (liveMemo.sig !== sig) {
        const set = new Set(c.map(keyOf));
        try { moveOld(c, set); } catch (e) { console.warn('[Дом] записи постов', e); }
        liveMemo = { sig, set };
    }
    return liveMemo.set;
}
export const bump = () => { liveMemo.sig = ''; };
const isLive = (x) => !x.post || liveKeys().has(x.post);

// ───────────── вещи и полки ─────────────

const NUMS = ['page', 'ver', 'year', 'n', 'max', 'price', 'roll'];
export function normItem(kind, x, defaults = {}) {
    const K = D.kindOf(kind);
    const it = {
        id: uid(), kind: D.KINDS[kind] ? kind : 'decor', name: cut(str(x?.name), 160), desc: cut(str(x?.desc), 600), story: cut(str(x?.story), 400),
        who: cut(str(Array.isArray(x?.who) ? x.who.join(', ') : x?.who), 80), from: cut(str(x?.from), 80),
        room: D.roomById(str(x?.room)) ? str(x.room) : D.roomById(defaults.room) ? defaults.room : K.room ? (D.roomById(K.room) ? K.room : D.roomFor(kind)) : '', spot: D.SPOTS.some(s => s[0] === str(x?.spot)) ? str(x.spot) : (defaults.spot || ''),
        img: str(x?.img), pic: cut(str(x?.pic), 700), at: storyDay() || '', src: defaults.src || 'me', post: defaults.post || '',
    };
    if (it.room && !it.spot && K.place) it.spot = D.DEFAULT_SPOT[it.kind] || 'shelf';
    for (const k of ['author', 'rule', 'cat', 'take', 'when', 'cost', 'artist', 'unit', 'day', 'meaning', 'care', 'to']) { const v = cut(str(x?.[k]), 300); if (v) it[k] = v; }
    for (const k of NUMS) if (x?.[k] != null && Number.isFinite(Number(x[k]))) it[k] = Math.round(Number(x[k]));
    if (kind === 'note') { it.from = cut(str(x?.from) || defaults.from || '', 60); it.to = cut(str(x?.to) || defaults.to || '', 60); }
    if (kind === 'plant') it.planted = str(x?.planted) || storyDay() || '';
    if (kind === 'hobby') { it.max = Math.max(1, it.max || 100); it.n = Math.max(0, Math.min(it.max, it.n || 0)); }
    if (kind === 'name') it.votes = {};
    if (kind === 'recipe') it.ver = Math.max(1, it.ver || 1);
    if (!it.name) it.name = K.one;
    return it;
}
export function addItem(kind, x, defaults = {}) { const it = x?.id && x?.kind ? x : normItem(kind, x, defaults); M().items.unshift(it); touch(); return it; }
export const itemById = (id) => M().items.find(x => x.id === id) || null;
export function setItem(id, patch) { const it = itemById(id); if (it) { Object.assign(it, patch); touch(); } return it; }
export function delItem(id) { const m = M(); m.items = m.items.filter(x => x.id !== id); touch(); }
export const itemsOf = (kind) => M().items.filter(x => x.kind === kind && isLive(x));
export const placedIn = (room) => M().items.filter(x => isLive(x) && D.KINDS[x.kind]?.place && x.room === room);
export const unplaced = () => M().items.filter(x => isLive(x) && D.KINDS[x.kind]?.place && !x.room);
/** Растение: стадия по дням истории с посадки. */
export function plantStage(it) {
    const a = it.planted || it.at; const b = storyDay();
    if (!a || !b) return 0;
    const days = Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
    return days >= 60 ? 4 : days >= 30 ? 3 : days >= 12 ? 2 : days >= 4 ? 1 : 0;
}
export const PLANT_STAGE = ['посажено', 'росток', 'растёт', 'взрослое', 'урожай'];
export const pair = () => defaultWho();

/** Полка: придумать n штук (умная модель). opts.ask — пожелание; opts.roll — кубик (свидания); opts.from/to — записки. */
export async function genKind(kind, { n = 3, ask = '', roll = 0, from = '', to = '', story = false } = {}) {
    const K = D.kindOf(kind);
    const who = pair();
    const have = itemsOf(kind).map(x => x.name).slice(0, 40);
    const pk = await planKeys();
    const plans = [...hiddenPlans(), ...pk.titles];
    const sys = `Ты — соавтор ролевой истории God Complex (AU по MCU, по-русски) и наполняешь их дом уютом — тот дом, что у них в этой эпохе (ниже). Сейчас: «${K.name}» — ${K.gen}. Нужно: ${n}.
Правила: конкретно и по-ихнему, верно их характерам, истории и эпохе (дата ниже); без драмы; новое — не повторяй то, что уже есть; заделы автора не трогать даже намёком.${K.pic ? '\nК каждому — pic: один кадр для картинки по-английски (что на картинке; без текста на картинке).' : ''}
Ответ — только JSON: {"items":[{"name":"","desc":"1–2 предложения","story":"откуда или почему, 1 предложение","who":"чьё или про кого"${K.extra ? `,${K.extra}` : ''}${K.pic ? ',"pic":""' : ''}}]}`;
    const recent = kind === 'diary' || kind === 'note' ? lastPosts(4) : '';
    const usr = [
        eraLine(),
        homeLine(),
        `Они: ${who.join(' и ')}.`,
        roll ? `Кубик: ${roll} из 20 — ${D.dateTone(roll)}.` : '',
        from || to ? `Записка${from ? ` от ${from}` : ''}${to ? ` для ${to}` : ''}.` : '',
        str(ask) ? `Пожелание автора: ${cut(str(ask), 300)}.` : '',
        have.length ? `Уже есть (не повторяй): ${have.join(' | ')}` : '',
        plans.length ? `Заделы автора — НЕ трогать: ${plans.join('; ')}` : '',
        recent ? `## Последние события\n${recent}` : '',
        `## О них\n${aboutText(who) || 'по своду истории и канону'}`,
    ].filter(Boolean).join('\n');
    const useStory = story || ['joy', 'name', 'song', 'recipe', 'book'].includes(kind);
    const j = await askJson(sys, usr, 2400, K.name, (x) => Array.isArray(x?.items) && x.items.length, useStory ? { who, pairs: true, world: false } : null);
    const out = [];
    for (const x of arr(j.items).slice(0, Math.max(n, 1) + 1)) {
        if (!str(x?.name) && !str(x?.desc)) continue;
        if (pk.re && (pk.re.test(`${x.name} ${x.desc} ${x.story}`) || pk.re.test(str(x.pic)))) continue;
        if (isDup(`${x.name} ${x.desc}`, out.map(y => `${y.name} ${y.desc}`)) || [...have, ...out.map(y => y.name)].some(h => str(x.name) && norm(h) === norm(x.name))) continue;
        const it = normItem(kind, { ...x, roll: roll || x.roll }, { src: 'ai', from, to });
        if (kind === 'diary') it.day = it.day || storyDay();
        out.push(it);
    }
    if (!out.length) throw new Error('Модель повторилась — попробуй ещё раз');
    M().items.unshift(...out);
    touch();
    return out;
}
/** Длинное — начало и длинный конец (последний пост — почти целиком): «первые 700 знаков» нынешнего поста — шапка и абзац. */
const mid = (t, n) => { t = String(t || ''); if (t.length <= n) return t; const h = Math.floor(n * 0.35); return `${t.slice(0, h).trimEnd()} […] ${t.slice(-(n - h)).trimStart()}`; };
function lastPosts(k) {
    const c = chat(); const out = [];
    for (let i = c.length - 1; i >= 0 && out.length < k; i--) { const m = c[i]; if (!m || m.extra?.type === 'comment' || m.is_system) continue; out.unshift(`${m.name}: ${mid(plain(m.mes), out.length ? 3000 : 12000)}`); }
    return out.join('\n\n');
}

// ───────────── особые действия полок ─────────────

/** Колода: тянуть карту (не тянутые — сначала). */
export function drawCard() {
    const all = itemsOf('card');
    if (!all.length) return null;
    let pool = all.filter(x => !x.drawn);
    if (!pool.length) { for (const x of all) x.drawn = false; pool = all; }
    const c = pool[Math.floor(Math.random() * pool.length)];
    c.drawn = true; c.drawnAt = storyDay() || '';
    touch();
    return c;
}
/** Баки: сказка на ночь из книги — его голосом. */
export async function bedtime(book) {
    const sys = 'Ты пишешь за Баки Барнса (God Complex, AU по MCU, по-русски): он пересказывает Хеди на ночь кусочек из своей книги — она просит, для неё это сложнее квантовой физики. 5–7 предложений, его голос: спокойно, тепло, немного по-старомодному, с его комментариями. Без цитат из книги — своими словами. Ответ — только JSON: {"tale":""}';
    const usr = `${eraLine()}\nКнига: «${book.name}»${book.author ? `, ${book.author}` : ''}. ${book.desc || ''}${book.page ? ` Закладка на странице ${book.page}.` : ''}`;
    const j = await askJson(sys, usr, 1200, 'сказка на ночь', (x) => str(x?.tale), null);
    book.tale = cut(str(j.tale), 1400);
    touch();
    return book.tale;
}
/** Догоняем век: что он думает (его голосом). */
export async function catchTake(it) {
    const sys = 'Ты — Баки Барнс (God Complex, AU по MCU, по-русски): человек из 40-х, догоняющий век. Скажи, что ты думаешь об этом — 1–3 предложения, твоим голосом: сдержанно, с сухим юмором, иногда трогательно. Ответ — только JSON: {"take":""}';
    const j = await askJson(sys, `${eraLine()}\nЧто это: ${it.name}${it.cat ? ` (${it.cat})` : ''}. ${it.desc || ''}`, 900, 'Догоняем век', (x) => str(x?.take), null);
    it.take = cut(str(j.take), 400); it.done = true;
    touch();
    return it.take;
}
/** Кроватка по инструкции: d20 и как прошла сборка. */
export function cribRoll() {
    const roll = d20();
    const text = D.cribOf(roll);
    M().nursery.crib = { roll, text, at: storyDay() || '' };
    touch();
    return { roll, text };
}
/** Голос за имя. */
export function vote(id, who, v) { const it = itemById(id); if (!it) return; it.votes = it.votes || {}; if (it.votes[who] === v) delete it.votes[who]; else it.votes[who] = v; touch(); }
export const votesOf = (it) => Object.values(it.votes || {}).reduce((a, v) => a + (v === 'love' ? 2 : v === 'ok' ? 1 : v === 'no' ? -2 : 0), 0);

// ───────────── картинки вещей ─────────────

export function itemPrompt(it, names = []) {
    const K = D.kindOf(it.kind);
    const y = storyYear();
    const era = y < 1950 ? 'the 1940s, period-accurate' : `present day, ${y}`;
    const base = str(it.pic) || `${it.name}. ${it.desc || ''}`;
    const people = names.length ? `\nPeople in frame: ${names.map((n, i) => `${short(n)} — the person from reference image ${i + 1} (keep the face exactly)`).join('; ')}.` : '';
    const st = artStyle();
    switch (K.pic) {
        case 'product': return `${base}\nA single object, centred, soft warm light on a plain cream background, cosy and detailed (${era}). Style: ${st}. No text, no letters, no logos, no real cover art.`;
        case 'dish': return `${base}\nA homemade dish on a table at home, warm evening light, steam, cosy (${era}). Style: ${st}. No text.`;
        case 'cat': return `${base}\nAlpine — a fluffy white cat — in a cosy apartment with red brick walls (${era}). Candid, funny, warm. Style: ${st}. No text.`;
        case 'dog': return `${base}\nFritz — a big German shepherd, the mascot of a WWII commando unit — in a snowy forest camp of 1943 among army tents. Candid, funny, warm. Style: ${st}. No text.`;
        case 'photo': return `${base}${people}\nA candid photograph (${era}), natural light, a real moment, slight film grain. No text.`;
        default: return `${base}${people}\nSetting: ${era}. A cosy, warm, candid moment; gentle light. Style: ${st}. No text, no letters.`;
    }
}
const PEOPLE_PIC = ['scene', 'photo'];
export async function drawItem(it) {
    if (!A?.drawPicture) throw new Error('Рисую через Life и Гардероб, а их нет');
    const K = D.kindOf(it.kind);
    const names = [];
    const refs = [];
    if (PEOPLE_PIC.includes(K.pic)) {
        const who = cast().filter(n => !it.who || norm(it.who).includes(norm(short(n))));
        for (const n of (who.length ? who : pair()).slice(0, 3)) { const r = await faceRef(n); if (r) { refs.push(r); names.push(n); } }
    }
    const img = await A.drawPicture(itemPrompt(it, names), { aspect: '1:1', max: 900, refs, prefix: `dom_${it.kind}`, who: names });
    it.img = img;
    touch();
    return img;
}

// ───────────── картинки из чата (для фото на стенах) ─────────────

export function chatImages(max = 40) {
    const out = [];
    const seen = new Set();
    const c = chat();
    for (let i = c.length - 1; i >= 0 && out.length < max; i--) {
        const m = c[i];
        if (!m) continue;
        const list = [m.extra?.image, ...arr(m.extra?.image_swipes), ...[...String(m.mes || '').matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(x => x[1])];
        for (const src of list) { const s = str(src); if (!s || seen.has(s) || /^data:image\/svg/.test(s)) continue; seen.add(s); out.push({ src: s, mes: i }); }
    }
    return out;
}

// ───────────── покупки: витрина от умной модели, оплата — счёт «за дом» в Life (LifeMoney, Life 0.71+) или банк Телефона ─────────────

const LM = () => { try { return globalThis.LifeMoney?.ready?.() ? globalThis.LifeMoney : null; } catch { return null; } };
let bankMod = null;
export async function bank() {
    if (bankMod !== null) return bankMod;
    try { const b = await import('/scripts/extensions/third-party/Phone-ST/bank.js'); bankMod = typeof b.getBank === 'function' ? b : false; } catch { bankMod = false; }
    return bankMod;
}
export function balance() { const lm = LM(); if (lm) { try { const b = lm.balance(lm.defaultPayer('dom')); if (b) return { v: b.v, text: `${b.text} · ${b.name}`, life: true }; } catch { /* */ } } if (!bankMod) return null; try { const bk = bankMod.getBank(); return { v: num(bk.balance), text: bankMod.fmtMoney(bk.balance) }; } catch { return null; } }
export function money(n) { try { const lm = LM(); if (lm) return lm.fmt(n); return bankMod?.fmtMoney ? bankMod.fmtMoney(n) : `$${Math.round(n).toLocaleString('ru-RU')}`; } catch { return `$${n}`; } }
export const priceNum = (p) => { const s = String(p ?? '').replace(/\s/g, '').replace(',', '.'); const m = s.match(/-?\d+(\.\d+)?/); return m ? Math.round(Number(m[0])) : 0; };
export async function pay(amount, label) {
    const lm = LM();
    if (lm && amount > 0) { const r = await lm.pay({ acc: lm.defaultPayer('dom'), amount, label: cut(label, 80), category: 'дом', src: 'dom' }); return r.ok ? { ok: true, name: r.name } : { ok: false, why: r.why || 'не вышло' }; }
    const b = await bank();
    if (!b || !(amount > 0)) return { ok: false, why: b ? '' : 'банк Телефона не найден — без списания' };
    try {
        const bal = num(b.getBank().balance);
        if (bal < amount) return { ok: false, why: `на счету ${b.fmtMoney(bal)} — не хватает` };
        b.addTransaction({ amount: -amount, label: cut(label, 80), category: 'дом' });
        return { ok: true };
    } catch (e) { return { ok: false, why: String(e?.message || e) }; }
}
export async function shopGen(cat, ask = '', more = false) {
    const name = D.SHOP_CATS.find(c => c[0] === cat)?.[1] || cat;
    const have = M().shop[cat]?.list || [];
    const sys = `Ты — продавец в ролевой истории God Complex: подбираешь вещи для их дома в этой эпохе (${D.home().shop}). Раздел: ${name}. 8 позиций разной цены: что это, каково вживую, кому из них понравится и почему. Цены — в долларах эпохи. Без брендов-подделок; всё — строго своей эпохи.
Ответ — только JSON: {"items":[{"name":"","desc":"1–2 предложения","price":0,"from":"где продаётся","pic":"предмет для картинки по-английски","room":"${roomEnum()}","spot":"shelf|wall|table|window|floor|bed|sofa|"}]}`;
    const usr = `${eraLine()}\n${homeLine()}${ask ? `\nПросьба: ${cut(ask, 200)}` : ''}${more && have.length ? `\nУже на витрине (не повторяй): ${have.map(x => x.name).join(', ')}` : ''}\nУ них дома уже есть: ${M().items.filter(x => D.KINDS[x.kind]?.place).map(x => x.name).slice(0, 30).join(', ') || 'почти ничего'}.`;
    const j = await askJson(sys, usr, 2600, `покупки: ${name}`, (x) => Array.isArray(x?.items) && x.items.length, null);
    const list = arr(j.items).filter(x => str(x?.name)).slice(0, 10).map(x => ({ ...x, _id: uid(), cat }));
    M().shop[cat] = { at: Date.now(), list: more ? [...have, ...list] : list };
    touch();
    return M().shop[cat].list;
}
export const shopList = (cat) => M().shop[cat]?.list || [];
export async function buy(x) {
    const kind = D.SHOP_KIND[x.cat] || 'decor';
    const price = priceNum(x.price);
    let paid = '';
    if (price > 0) {
        const r = await pay(price, `Дом: ${x.name}`);
        if (!r.ok && r.why && !/не найден/.test(r.why)) throw new Error(r.why);
        paid = r.ok ? `−${money(price)}${r.name ? ` · ${r.name}` : ''}` : r.why;
    }
    const it = addItem(kind, { ...x, price }, { src: 'shop' });
    const list = shopList(x.cat); const k = list.indexOf(x); if (k >= 0) list.splice(k, 1);
    touch();
    return { it, paid };
}

// ───────────── Летописец: новое в доме, записки, счастливые моменты ─────────────

/** Комнаты этой эпохи для схем модели: «kitchen|living|…|». */
export const roomEnum = () => `${D.placeRooms().map(r => r.id).join('|')}|`;
const chronRule = () => `dom — дом и уют по ЭТОМУ посту (только то, что в посте есть): {"new":[{"kind":"decor|plush|book|plant|photo|recipe|hobby|nursery","name":"что, 2–6 слов","who":"кто купил, подарил или сделал","room":"${roomEnum()}"}],"read":"книга, которую Баки взялся читать, или пусто","note":{"from":"","to":"","t":"записка, если в посте её написали или оставили"},"joy":"счастливый тёплый момент поста, 4–12 слов, или пусто"${chronMore()}}. Пустое не пиши; нечего — {}.`;
/** Добавки седьмой волны к схеме Летописца (дела, посылки, поездки) — их ставит wave.js. */
let chronMore = () => '';
export function setChronMore(fn) { chronMore = fn; }
const homeRe = () => D.home().re;
export function chronHook(i) {
    if (!cfg().on || !cfg().chron || !hasChat()) return null;
    const m = chat()[i];
    const t = plain(m?.mes || '');
    if (!homeRe().test(`${t} ${clock().loc}`) && !/купил|подарил|повесил|посадил|записк|книг|плюшев|игрушк|рецепт|счастлив|смеял|улыб|заказал|посылк|сломал|починил|кран|полк|магнит|поездк/i.test(t)) return null;
    const books = itemsOf('book').slice(0, 8).map(b => b.name);
    return { key: '"dom": {}', rule: chronRule(), input: `ДОМ: ${books.length ? `книги Баки: ${books.join(', ')}` : 'книг пока нет'}.`, tokens: 180 };
}
/** Седьмая волна: свои строки уютных деталей и разбор Летописца (посылки, дела, магниты, рост, сезон). */
const noteHooks = [];
const afterHooks = [];
export function addNote(fn) { noteHooks.push(fn); }
export function addAfter(fn) { afterHooks.push(fn); }
export function afterPost(i, j, msg) {
    const d = j?.dom;
    if (!d || typeof d !== 'object') return [];
    const post = keyOf(msg || chat()[i]);
    const out = [];
    for (const f of afterHooks) { try { out.push(...(f(d, post, i) || [])); } catch (e) { console.warn('[Дом] после поста', e); } }
    const m = M();
    for (const x of arr(d.new).slice(0, 4)) {
        const name = cut(str(x?.name), 80);
        if (!name || m.items.some(y => norm(y.name) === norm(name)) || m.sugg.some(y => norm(y.name) === norm(name))) continue;
        m.sugg.unshift({ id: uid(), kind: D.KINDS[str(x?.kind)] ? str(x.kind) : 'decor', name, who: cut(str(x?.who), 60), room: D.roomById(str(x?.room)) ? str(x.room) : '', post, mes: i });
        out.push(`Новое в доме: ${name}`);
    }
    m.sugg = m.sugg.slice(0, 30);
    const nt = d.note;
    if (nt && str(nt.t) && !m.items.some(y => y.kind === 'note' && y.post === post)) { addItem('note', { name: cut(str(nt.t), 300), from: str(nt.from), to: str(nt.to) }, { src: 'post', post, from: str(nt.from), to: str(nt.to) }); out.push('Записка — на холодильнике'); }
    if (str(d.joy) && !m.items.some(y => y.kind === 'joy' && y.post === post)) {
        const img = chatImages(80).find(x => x.mes === i)?.src || '';
        addItem('joy', { name: cut(str(d.joy), 160), img, day: storyDay() }, { src: 'post', post });
        out.push('В банку хорошего — записка');
    }
    if (str(d.read)) {
        const b = itemsOf('book').find(x => norm(x.name).includes(norm(d.read)) || norm(d.read).includes(norm(x.name)));
        if (b) { for (const y of itemsOf('book')) y.reading = y === b; touch(); }
        else if (!m.sugg.some(y => norm(y.name) === norm(d.read))) m.sugg.unshift({ id: uid(), kind: 'book', name: cut(str(d.read), 80), who: 'Баки', room: 'living', post, mes: i, read: true });
    }
    touch();
    return out;
}
export const suggestions = () => M().sugg.filter(x => !x.post || liveKeys().has(x.post));
export function acceptSugg(id) {
    const m = M(); const x = m.sugg.find(y => y.id === id); if (!x) return null;
    m.sugg = m.sugg.filter(y => y.id !== id);
    const it = addItem(x.kind, { name: x.name, who: x.who, room: x.room }, { src: 'story' });
    if (x.read) { for (const y of itemsOf('book')) y.reading = y === it; }
    touch();
    return it;
}
export function dropSugg(id) { const m = M(); m.sugg = m.sugg.filter(y => y.id !== id); touch(); }
/** Из истории: что у них дома уже есть по свод/посты (вещи, подарки, покупки). */
export async function fromStory() {
    const sys = `Ты — архивист ролевой истории God Complex. Выпиши вещи, которые по истории есть у них дома в этой эпохе (где живут — ниже): покупки, подарки, декор, фото на стенах, книги, плюшевые, растения, вещи для малыша. Только то, что правда было; не выдумывай.
Ответ — только JSON: {"items":[{"kind":"decor|plush|book|plant|photo|recipe|hobby|nursery","name":"","desc":"","who":"чьё или кто подарил","room":"${roomEnum()}","spot":"shelf|wall|table|window|floor|bed|sofa|fridge|"}]}. Не больше 20.`;
    const usr = `${eraLine()}\n${homeLine()}\nУже есть (не повторяй): ${M().items.map(x => x.name).slice(0, 60).join(', ') || 'ничего'}.\n## Последние посты\n${lastPosts(10)}`;
    const j = await askJson(sys, usr, 3200, 'из истории', (x) => Array.isArray(x?.items), { who: pair(), pairs: false, world: true });
    return arr(j.items).filter(x => str(x?.name) && !M().items.some(y => norm(y.name) === norm(x.name)));
}

// ───────────── заметка модели и разовые сцены ─────────────

export function shot(key, text) {
    const m = M();
    m.shots = m.shots.filter(x => x.key !== key);
    m.shots.push({ id: uid(), key, text: cut(text, 900), at: chat().length - 1 });
    touch();
    try { A?.updatePrompt?.(); } catch { /* */ }
}
/** После ответа модели — разовые сцены отыграны. */
export function spendShots(i) { const m = M(); const n = m.shots.length; m.shots = m.shots.filter(x => x.at >= i); if (m.shots.length !== n) touch(); }
// «Манхэттен», «Вайоминг», «лавка» есть и в домашних приметах, и в адресе бара за углом: такое слово — ещё не дома, если место чужое
const STRONG_HOME = /квартир|(?<![а-яё])дом(?:а|е|у|ом)?(?![а-яё])|кухн|спальн|гостин(?!иц)|ванн|детск|прихож|трейлер|сарай|палатк|лагер|кают|камбуз|мостик|трюм|корабл|скитал/i;
const ELSEWHERE = /улиц|переул|(?<![а-яё])бар(?:е|а|у)?(?![а-яё])|кафе|кофейн|кондитерск|ресторан|магазин|почт|заправк|площад|(?<![а-яё])парк(?!ов|ет)|каток|театр|музе|офис|вокзал|аэропорт|в машине|такси|метро|церк|стройк|набережн|(?<![а-яё])мост(?:у|а)?(?![а-яё])/i;
const NOT_OURS = /гостиниц|отел|мотел|хостел|больниц|клиник|госпитал|тюрьм/i;
/** Сцена у них дома? По месту из Horae. */
export function isHomeLoc(loc) {
    const t = String(loc || '');
    if (!homeRe().test(t) || NOT_OURS.test(t)) return false;
    return STRONG_HOME.test(t.split(/\s*[·・›>]\s*/).filter(Boolean).slice(-2).join(' · ')) || !ELSEWHERE.test(t);
}
export const atHome = () => cfg().prompt === 'always' || isHomeLoc(clock().loc);
export function promptNote(type) {
    if (!cfg().on || cfg().prompt === 'off' || !hasChat() || type === 'quiet' || type === 'impersonate') return '';
    const out = [];
    for (const s of M().shots) out.push(s.text);
    if (!atHome()) return out.join('\n');
    const lines = [];
    const rd = itemsOf('book').find(b => b.reading);
    if (rd) lines.push(`Баки сейчас читает «${rd.name}»${rd.author ? ` (${rd.author})` : ''}${rd.page ? `, закладка на ${rd.page}-й` : ''}`);
    const notes = itemsOf('note').slice(0, 2);
    if (notes.length) lines.push(`на холодильнике ${notes.map(n => `записка${n.from ? ` от ${short(n.from)}` : ''}: «${cut(n.name, 90)}»`).join('; ')}`);
    const hb = itemsOf('hobby').find(h => h.n > 0 && h.n < h.max);
    if (hb) lines.push(`${hb.name}: ${hb.n}/${hb.max}${hb.unit ? ` ${hb.unit}` : ''}`);
    const fresh = M().items.filter(x => isLive(x) && D.KINDS[x.kind]?.place && x.room && x.src !== 'ai').slice(0, 3);
    if (fresh.length) lines.push(`недавно в доме: ${fresh.map(x => `${x.name} (${D.roomById(x.room)?.name.toLowerCase()}${x.spot ? `, ${D.spotName(x.spot)}` : ''})`).join(', ')}`);
    const nm = itemsOf('name').filter(x => votesOf(x) > 0).sort((a, b) => votesOf(b) - votesOf(a)).slice(0, 3);
    if (nm.length) lines.push(`имена для дочки в шорт-листе: ${nm.map(x => `${x.name}${Object.entries(x.votes || {}).filter(([, v]) => v === 'love').map(([w]) => ` (${short(w)} за)`).join('')}`).join(', ')}`);
    const cb = M().nursery.crib;
    if (cb?.text && itemsOf('nursery').length) lines.push('в детской кроватка уже собрана');
    for (const f of noteHooks) { try { lines.push(...(f() || []).filter(Boolean)); } catch (e) { console.warn('[Дом] заметка', e); } }
    if (lines.length) out.push(`[Дом — уютные детали (вплетай к месту, деталью, без пересказа и не как сюжет): ${lines.join('; ')}.]`);
    return out.join('\n');
}
