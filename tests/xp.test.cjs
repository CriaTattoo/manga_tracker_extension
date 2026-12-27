const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function setup() {
  const files = ['core/siteAdapters', 'core/xpCalculator', 'core/storage', 'tabs/statsTab'];
  const source = files.map(f => readFileSync(join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
  const now = new Date(2026, 11, 28, 12).getTime();
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const context = {
    Date: Clock, console, APP_VERSION: '6.0.5',
    chrome: { storage: { local: { set: async () => {} } } }
  };
  return vm.runInNewContext(source + '\n;({ x: XpCalculator, store: StorageManager, tab: StatsTab, context: globalThis })', context);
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
  await store.importData(JSON.stringify({ history, mangas: [{ title: 'A', status: 'lido' }] }));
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
  assert(await store.importData(store.exportData()));
  assert.deepEqual(score(), before);
  assert.equal(store.data.xpFormulaVersion, x.formulaVersion);
});

test('a new chapter preserves the previous total even if older labels are missing', async () => {
  const { store } = setup();
  const entry = { mangaId: 'm', chapter: '2', readAt: '2026-11-01T12:00:00Z' };
  await store.importData(JSON.stringify({ history: [{ ...entry, chaptersCount: 8 }] }));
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
