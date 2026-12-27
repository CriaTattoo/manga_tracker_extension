const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function setup() {
  const files = ['core/siteAdapters', 'core/xpCalculator', 'core/readingOrigin', 'canvas/chartRenderer', 'core/storage', 'tabs/statsTab'];
  const source = files.map(f => readFileSync(join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
  const now = new Date(2026, 11, 28, 12).getTime();
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const context = {
    Date: Clock, console, structuredClone, APP_VERSION: '6.0.6',
    chrome: { storage: { local: { set: async () => {} } } }
  };
  return vm.runInNewContext(source + '\n;({ chart: ChartRenderer, x: XpCalculator, store: StorageManager, tab: StatsTab, context: globalThis })', context);
}

test('legacy counts, explicit batches, incomplete lists and repeated labels', () => {
  const { x } = setup();
  for (const [item, expected] of [
    [{ chapter: '141' }, 1],
    [{ chapters: ['1', '2', '2'] }, 3],
    [{ capitulos: '8', data: '2026-01-01' }, 8],
    [{ chaptersCount: 1, chapters: ['2', '4'] }, 2],
    [{ chaptersCount: 10, chapters: ['2', '4'] }, 10],
    [{ firstChapter: '9', lastChapter: '20' }, 2],
    [{ firstChapter: '9', lastChapter: '20', isBatch: true }, 12]
  ]) {
    assert.equal(x.getChapterCount(item), expected);
    assert.equal(x.getChapterCount(x.normalizeEntry(x.normalizeEntry(item))), expected);
  }
});

test('Monday boundary, compaction, pruning, decay and JSON round trip', async () => {
  const { x, store } = setup();
  const history = [0, 1, 2, 3, 4, 5].map(i => ({
    mangaId: 'm', chapter: '1', readAt: new Date(2026, 11, 28 - i * 7, 0, 2).toISOString()
  }));
  for (const minute of [-2, 3]) history.push({
    mangaId: 'm', chapter: '1', readAt: new Date(2026, 11, 28, 0, minute).toISOString()
  });
  store.data = store.parseBackup(JSON.stringify({ history, mangas: [{ title: 'A', status: 'lido' }] })).data;
  const score = () => x.calculateReaderScore(x.scoringHistory(store.data), store.data.mangas);
  assert.equal(score().totalXP, 50);
  assert.equal(score().weeklyXP, 16);
  const before = score();
  await store.compactLegacyHistory();
  assert.equal(store.data.history.length, 7);
  assert.deepEqual(score(), before);
  await store.compactLegacyHistory();
  assert.deepEqual(score(), before);
  x.limitHistory(store.data, 1);
  assert.deepEqual(score(), before);
  store.data = store.parseBackup(store.exportData()).data;
  assert.deepEqual(score(), before);
  assert.equal(store.data.xpFormulaVersion, x.formulaVersion);
});

test('a new chapter preserves the previous total even if older labels are missing', async () => {
  const { store } = setup();
  const entry = { mangaId: 'm', chapter: '2', readAt: '2026-11-01T12:00:00Z' };
  store.data = store.parseBackup(JSON.stringify({ history: [{ ...entry, chaptersCount: 8 }] })).data;
  await store.addToHistory({ ...entry, chapter: '3' });
  assert.equal(store.data.history[0].chaptersCount, 9);
});

test('statement matches the badge and discloses unlisted reads in both languages', () => {
  const { context, tab, x } = setup();
  const node = () => ({
    children: [], append(...items) { this.children.push(...items); },
    replaceChildren() { this.children = []; }
  });
  const elements = {};
  context.document = { createElement: node, getElementById: id => elements[id] ??= node() };
  const data = {
    history: [{ chaptersCount: 18, chapters: ['1'], readAt: '2026-01-01' }],
    mangas: [{ status: 'lido' }, { status: 'vou ler' }]
  };
  for (const en of [true, false]) {
    context.window = { I18n: { isEn: () => en, getLocale: () => en ? 'en-US' : 'pt-BR' } };
    tab.renderXpStatement(x.getGlobalStats(data.history, data.mangas), data);
    assert.equal(elements.xpStatementTotal.textContent, '57 XP');
    assert.match(elements.xpStatementNote.textContent, /17/);
    const groups = elements.xpStatementRows.children;
    assert.deepEqual(groups.map(g => g.children[0].children[1].textContent), ['54 XP', '3 XP']);
  }
});

test('card opens scoped stats, respects IDs and excludes anonymous archive', () => {
  const { tab, store, context, x } = setup();
  const data = store.data = {
    mangas: [{ id: 'a', title: 'One Piece' }, { id: 'b', title: 'Urek' }],
    history: [{ mangaId: 'a', title: 'Old' }, { title: ' one piece ' },
      { mangaId: 'b', title: 'One Piece' }, { title: 'Urek' }],
    xpArchive: [{ chaptersCount: 20 }]
  };
  context.document = { getElementById: () => null };
  let active;
  tab.manager = { switchTab: name => { active = name; } };
  tab.openManga('a');
  assert.equal(active, 'stats');
  const scope = tab.filteredData();
  assert.deepEqual(scope.history, data.history.slice(0, 2));
  assert.equal(scope.mangas.length, 1);
  assert.equal(x.scoringHistory(scope).length, 2);
  assert.equal(data.history.length, 4);
  tab.selectedMangaId = '';
  assert.equal(tab.filteredData(), data);
  assert.equal(x.scoringHistory(data).length, 5);
});

test('selector switches manga and resets when selection disappears', () => {
  const { tab, store, context } = setup();
  store.data = { mangas: [{ id: 2, title: 'Urek' }], history: [] };
  let change;
  context.document = { getElementById: id => id === 'statsMangaFilter'
    ? { addEventListener: (_, fn) => { change = fn; } } : null };
  let scope;
  tab.loadStats = () => { scope = tab.filteredData(); };
  tab.bindEvents();
  change({ target: { value: '2' } });
  assert.equal(scope.mangas[0].title, 'Urek');
  assert.equal(scope.history.length, 0);
  store.data.mangas = [];
  assert.equal(tab.filteredData(), store.data);
  assert.equal(tab.selectedMangaId, '');
});

test('statistics can reclassify, include and undo a bookmark without granting XP on toggle', async () => {
  const { tab, context, store, x } = setup();
  const nodes = {};
  const create = tag => {
    const node = { append() {}, replaceChildren() {}, querySelector: () => null };
    (nodes[tag] ??= []).push(node);
    return node;
  };
  context.window = { I18n: { isEn: () => true, getLocale: () => 'en' } };
  context.document = { getElementById: () => create('div'), createElement: create };
  store.data = { history: [{ title: 'Test', chapter: '60', chaptersCount: 60, readAt: '2025-01-01' }] };
  const render = () => tab.renderOrigins(store.data);
  tab.manager = { refreshCurrentTab: render };
  tab.loadStats = render;
  render();
  assert.equal(nodes.summary[0].className, 'pending');
  await nodes.button[1].onclick();
  assert.equal(tab.visibleHistory(store.data).length, 0);
  assert.equal(nodes.summary[1].className, undefined);
  nodes.input[0].checked = true;
  nodes.input[0].onchange();
  assert.equal(tab.visibleHistory(store.data).length, 1);
  assert.equal(x.calculateReaderScore(store.data.history).readXP, 0);
  await nodes.button.at(-2).onclick();
  assert.equal(x.getReadingCounts(store.data.history).totalCount, 60);
  assert.ok(x.calculateReaderScore(store.data.history).readXP > 0);
});

test('chart filter syncs with settings, survives reload and keeps real reads in every period', async () => {
  const { tab, chart, store, context, x } = setup();
  const row = { readAt: '2026-01-01T12:00:00Z', mangaId: 'a', chaptersCount: 1 };
  store.data = { settings: {}, mangas: [{id:'a'}, {id:'b'}], history: [
    row, { ...row, chaptersCount: 70, origin: 'checkpoint' }, { ...row, mangaId:'b', chaptersCount: 3 }
  ], xpArchive: [{ ...row, chaptersCount: 2 }] };
  const control = () => ({ addEventListener(name, fn) { this[name] = fn; } });
  const chartHideBookmarks = control(), settingsHideBookmarks = control();
  context.document = { getElementById: id => ({chartHideBookmarks, settingsHideBookmarks})[id] };
  let stored;
  context.chrome.storage.local.set = async ({mangaData}) => { stored = structuredClone(mangaData); };
  tab.manager = { currentTab: 'settings' };
  tab.bindEvents();
  const verify = expected => {
    const history = tab.chartRows(tab.filteredData());
    for (const period of ['day','week','month','year'])
      assert.deepEqual([...chart.getHistoryBucketCounts(history, period).values()], [expected]);
  };
  tab.syncChartControls();
  assert.equal(chartHideBookmarks.checked, true);
  verify(6);
  await settingsHideBookmarks.change({target:{checked:false}});
  store.data = stored;
  tab.syncChartControls();
  assert.equal(chartHideBookmarks.checked, false);
  verify(76);
  tab.selectedMangaId = 'a';
  verify(71);
  assert.equal(x.getReadingCounts(x.scoringHistory(tab.filteredData())).totalCount, 1);
  await chartHideBookmarks.change({target:{checked:true}});
  assert.equal(settingsHideBookmarks.checked, true);
  verify(1);
});

test('day details use local session end, selected title and chart bookmark preference', () => {
  const { tab, store } = setup();
  const sat = new Date(2026, 11, 26, 23, 59, 59, 999);
  const sun = new Date(2026, 11, 27);
  const row = { title: 'Test', mangaId: 'a', readAt: sat.toISOString(), chapter: '71' };
  store.data = { settings: {}, mangas: [{id:'a',title:'Test'}, {id:'b',title:'Other'}], history: [
    row, { ...row, endedAt: sun.toISOString(), chaptersCount: 4 },
    { ...row, origin: 'checkpoint', chaptersCount: 70 }, { ...row, mangaId: 'b' }
  ], xpArchive: [{readAt:sun.toISOString(), chaptersCount: 5}] };
  const days = (from,to) => tab.readingDays(tab.chartRows(tab.filteredData()),from,to);
  assert.equal(days(sun)[0].count, 9);
  tab.selectedMangaId = 'a';
  assert.equal(days(sat)[0].count, 1);
  assert.equal(days(sun)[0].count, 4);
  assert.equal(days(new Date(2026,11,25)).length, 0);
  store.data.settings.hideChartBookmarks = false;
  assert.deepEqual(Array.from(days(sat,sun),d => d.count), [4,71]);
});

test('chart clicks target the same point as hover and ignore outside clicks', () => {
  const { chart } = setup();
  const canvas = {};
  const points = [{x:45},{x:145},{x:245}];
  chart.plots.set(canvas, { points, left:45, right:245, top:30, bottom:230 });
  assert.equal(chart.pointAt(canvas, 100, 90), points[1]);
  assert.equal(chart.pointAt(canvas, 245, 230), points[2]);
  assert.equal(chart.pointAt(canvas, 10, 90), null);
  assert.equal(chart.pointAt(canvas, 145, 250), null);
});

test('weekly day click opens a dialog showing only that day, with chapter labels', () => {
  const { tab, context } = setup();
  const nodes = [];
  const create = tag => {
    const node = { tag, style: {}, setAttribute() {}, append() {}, appendChild() {}, replaceChildren() {},
      addEventListener(name, fn) { this[name] = fn; }, showModal() { this.open = true; } };
    nodes.push(node);
    return node;
  };
  context.window = { I18n: { isEn: () => true, getLocale: () => 'en' } };
  context.document = { body:create('body'), createElement:create, getElementById: () => create('div') };
  tab.renderWeeklyXpAccordion([
    { readAt: new Date(2026,11,27,13), title:'Sunday', chapters:['7','8'] },
    { readAt: new Date(2026,11,26,13), title:'Saturday', chapter:'6' }
  ], []);
  nodes.filter(n => n.tag === 'button' && n.className.includes('active')).at(-1).click();
  assert.ok(nodes.find(n => n.tag === 'dialog').open);
  assert.deepEqual(nodes.filter(n => n.tag === 'b').map(n => n.textContent), ['Sunday']);
  assert.ok(nodes.some(n => n.tag === 'p' && n.textContent.includes('7, 8')));
});
