// Дома ли сцена: «Манхэттен» и «Вайоминг» в адресе бара — ещё не дом; гостиница — не гостиная.
import assert from 'node:assert/strict';
let loc = '', date = '2024-12-28';
const ctx = { chat: [], chatMetadata: {}, extensionSettings: {}, name1: 'Хеди', saveMetadataDebounced() {}, saveSettingsDebounced() {} };
globalThis.SillyTavern = { getContext: () => ctx };
const C = await import('../core.js'), D = await import('../data.js');
C.setApi({ hasChat: () => true, canonName: String, sameName: (a, b) => a === b, shortName: String, worldState: () => ({ timestamp: { story_date: date, story_time: '19:00' }, scene: { location: loc } }), parseDate: (s) => new Date(s), updatePrompt() {} });
const at = (l) => { loc = l; return C.atHome(); };
for (const l of ['Квартира·Кухня', 'Дом на Манхэттене·Спальня', 'Квартира·Ванная', 'Дом·Крыша', 'Лавка Марко', 'Квартира на тихой улице·Кухня', 'Дом']) assert.equal(at(l), true, `дома: ${l}`);
for (const l of ['Улицы Манхэттена·Служебный переулок у кондитерской', 'Улицы Манхэттена·В машине у лавки', 'Манхэттен·Кафе на углу', 'Манхэттен·Гранд-Отель·Номер 402', 'Гостиница «Плаза» на Манхэттене', 'Клиника·Кабинет 3', 'Центральный парк', '']) assert.equal(at(l), false, `не дома: ${l}`);
date = '2016-12-23'; C.bump?.();
if (/2016|2017/.test(D.home().id)) { assert.equal(at('Вайоминг·городок у поляны·бар'), false, 'бар в Вайоминге — не трейлер'); assert.equal(at('Вайоминг·Трейлер'), true); assert.equal(at('Вайоминг·поляна в лесу'), true); }
console.log('дом · дома ли сцена: все проверки прошли', D.home().id);
