const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup() {
  const data = {
    sites: [{ id: 'site', name: 'A', url: 'https://example.org/' }],
    mangas: [{ id: 'a', title: 'Volume A', siteId: 'site', status: 'lido' }],
    history: [{ id: 'h', mangaId: 'old', title: 'Volume A', chapter: '1', readAt: '2026-02-01T13:00:00Z' }],
    settings: { nickname: 'Local', floatingButtonSize: 45 }
  };
  const db = { mangaData: data, readerNickname: 'Local' };
  const writes = [];
  const local = {
    async remove(key) { delete db[key]; },
    async get() { return structuredClone(db); },
    async set(patch) {
      writes.push(Object.keys(patch));
      Object.assign(db, JSON.parse(JSON.stringify(patch)));
    }
  };
  const ctx = { URL, structuredClone, crypto, console, APP_VERSION: '6.0.6', chrome: { storage: { local } } };
  const code = ['siteAdapters','xpCalculator','readingOrigin','storage','importBackup','progressReview'].map(name =>
    fs.readFileSync(path.join(__dirname, '../js/core', name + '.js'), 'utf8')).join('\n');
  const [store, engine, xp, review] = vm.runInNewContext(code + ';[StorageManager, BackupImport, XpCalculator, ProgressReview]', ctx);
  const plan = (input, restore) => engine.plan(store.parseBackup(JSON.stringify(input)), restore);
  return { db, local, writes, store, engine, plan, xp, review, ctx, origin: ctx.ReadingOrigin };
}

test('site lists are merge-only even with empty library fields and duplicate site IDs', async () => {
  const { db, writes, engine, plan } = setup();
  const preview = await plan({ sites: [
    { id: 'alias', name: 'A', url: 'https://example.org' },
    { id: 'site', name: 'B', url: 'https://example.net/' }
  ], mangas: [], history: [] });
  assert.equal(writes.length, 0);
  await assert.rejects(engine.apply(preview, 'replace'), /mode/);
  assert.equal(writes.length, 0);
  await engine.apply(preview, 'merge');
  assert.equal(db.mangaData.sites.filter(s => !s.isNative).length, 2);
  assert.equal(db.mangaData.history.length, 1);
  assert.equal(db.mangaData.mangas.length, 1);
  assert.equal(new Set(db.mangaData.sites.map(s => s.id)).size, db.mangaData.sites.length);
});

test('repeat import keeps reading totals and resolves legacy aliases', async () => {
  const { db, engine, plan, xp } = setup();
  const file = structuredClone(db.mangaData);
  file.settings.nickname = 'Other';
  file.history.push({ id: 'h2', mangaId: 'a', chapter: '2', readAt: '2026-02-02T12:00:00Z' });
  for (let i = 0; i < 2; i++) {
    await engine.apply(await plan(file), 'merge');
    assert.equal(db.mangaData.history.length, 2);
    assert.equal(db.readerNickname, 'Local');
    assert.equal(xp.calculateReaderScore(db.mangaData.history, db.mangaData.mangas).totalXP, 8);
  }
});

test('replacement backs up first and recovery can restore data and nickname', async () => {
  const { db, writes, engine, plan } = setup();
  const original = structuredClone(db.mangaData);
  const preview = await plan({ mangas: [{ id: 'b', title: 'B' }], sites: [], history: [], settings: { nickname: 'New' } });
  await engine.apply(preview, 'replace');
  assert.deepEqual(writes[0], ['pendingImportBackup']);
  assert.deepEqual(db.preImportBackup.data, original);
  assert.equal(db.readerNickname, 'New');
  assert.equal(db.mangaData.history.length, 0);
  await engine.apply(await plan(db.preImportBackup.data, true), 'replace');
  assert.equal(db.readerNickname, 'Local');
  assert.equal(db.mangaData.history.length, 1);
  assert.equal(db.mangaData.settings.floatingButtonSize, 45);
  assert.equal(db.preImportBackup.data.mangas[0].title, 'B');
});

test('blocked backup, unreadable backup, or stale preview never overwrites the library', async () => {
  for (const failure of ['write', 'read', 'stale']) {
    const { local, db, engine, plan } = setup();
    const preview = await plan({ mangas: [{ title: 'New' }] });
    if (failure === 'write') local.set = async () => { throw Error('quota'); };
    if (failure === 'read') local.get = async () => ({ mangaData: db.mangaData });
    if (failure === 'stale') db.mangaData.history.push({ chapter: '3' });
    const original = structuredClone(db.mangaData);
    await assert.rejects(engine.apply(preview, 'merge'), /quota|backup|stale/);
    assert.deepEqual(db.mangaData, original);
  }
});

test('invalid files cannot write data', () => {
  const { store, writes } = setup();
  for (const content of ['{', '{}', '{"sites":123}', '{"history":[{}]}', '{"mangas":[{"title":""}]}'])
    assert.throws(() => store.parseBackup(content));
  assert.equal(writes.length, 0);
});

test('compacted and original histories merge both ways without removing a later reread', async () => {
  const { db, store, engine, xp } = setup();
  const base = db.mangaData;
  base.history[0].mangaId = 'a';
  base.history.push({ ...base.history[0], id: 'second', chapter: '2', readAt: '2026-02-01T13:05:00Z' });
  store.data = structuredClone(base);
  await store.compactLegacyHistory();
  assert.equal(store.data.history.length, 1);
  for (const [a, b] of [[base, store.data], [store.data, base]]) {
    const other = structuredClone(b);
    other.history.push({ ...base.history[0], id: 'later', readAt: '2026-02-03T13:00:00Z' });
    const result = engine.merge(a, other);
    assert.equal(xp.getReadingCounts(result.history).totalCount, 3);
  }
});

test('failed final write keeps the previous recovery point', async () => {
  const { db, engine, local, plan } = setup();
  db.preImportBackup = { createdAt: 'earlier' };
  const preview = await plan({ mangas: [{ title: 'B' }] });
  const write = local.set;
  local.set = patch => {
    if (patch.mangaData) throw Error('quota');
    return write(patch);
  };
  await assert.rejects(engine.apply(preview, 'merge'), /quota/);
  assert.equal(db.preImportBackup.createdAt, 'earlier');
  assert.equal(db.pendingImportBackup, undefined);
});

test('both file inputs preview without saving, cancel, then explicit confirmation and download', async () => {
  const { ctx, writes, db } = setup();
  const html = fs.readFileSync(path.join(__dirname, '../manager.html'), 'utf8');
  const make = () => ({
    children: [], append(x) { this.children.push(x); }, replaceChildren() { this.children = []; },
    addEventListener(key, fn) { this[key] = fn; }, showModal() { this.open = true; },
    close() { this.open = false; this.onclose(); }
  });
  const nodes = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], make()]));
  const merge = make(), replace = make();
  nodes.importPreview.querySelector = selector => selector.includes('merge') ? merge : replace;
  ctx.document = { createElement: make, getElementById: id => nodes[id] };
  ctx.window = make();
  ctx.chrome.storage.onChanged = { addListener() {} };
  ctx.I18n = { isEn: () => false, getLocale: () => 'pt-BR' };
  let downloaded;
  const manager = {
    getExportTimestamp: () => 'date', downloadFile: json => { downloaded = JSON.parse(json); },
    loadAllData() {}, updateHeroHUD() {}, showNotification() {}
  };
  const source = fs.readFileSync(path.join(__dirname, '../js/importDialog.js'), 'utf8');
  vm.runInContext(source + ';ImportDialog', ctx).init(manager, nodes.globalFileInput);
  for (const input of [nodes.globalFileInput, nodes.backupFileInput]) {
    input.files = [{ name: 'B.JSON', text: async () => JSON.stringify({ mangas: [{ title: 'B' }], sites: [], history: [] }) }];
    await input.change();
    assert.equal(nodes.importPreview.open, true);
    assert.equal(nodes.importRows.children.length, 6);
    assert.equal(writes.length, 0);
    if (input === nodes.globalFileInput) nodes.cancelImport.onclick();
  }
  replace.checked = true;
  replace.onchange();
  assert.equal(nodes.applyImport.disabled, true);
  await nodes.applyImport.onclick();
  assert.equal(writes.length, 0);
  nodes.replaceConfirmed.checked = true;
  nodes.replaceConfirmed.onchange();
  await nodes.applyImport.onclick();
  assert.equal(downloaded.schemaVersion, 1);
  assert.equal(downloaded._metadata.version, '6.0.6');
  assert.equal(downloaded.mangas[0].title, 'Volume A');
  assert.equal(db.mangaData.mangas[0].title, 'B');
});

test('legacy JSON migrates once, preserves data and keeps version numbers independent', () => {
  const { store, db, xp } = setup();
  const raw = structuredClone(db.mangaData);
  raw.readerNickname = 'Legacy';
  raw.history = [{ mangaId: 71, chapter: 42, capitulos: '7', date: '2026-02-01T10:00:00-03:00' }];
  const input = JSON.stringify(raw);
  const parsed = store.parseBackup(input);
  assert.equal(parsed.sourceVersion, 0);
  const file = store.exportData(parsed.data);
  const next = store.parseBackup(file);
  assert.equal(next.sourceVersion, 1);
  assert.equal(next.data._metadata.version, '6.0.6');
  assert.equal(next.data.settings.nickname, 'Legacy');
  assert.equal(next.data.history[0].mangaId, '71');
  assert.equal(next.data.history[0].readAt, '2026-02-01T13:00:00.000Z');
  assert.equal(next.data.history[0].chaptersCount, 7);
  assert.equal(next.data.xpFormulaVersion, xp.formulaVersion);
  assert.equal(JSON.stringify(next.data.history), JSON.stringify(parsed.data.history));
  assert.equal(JSON.stringify(raw), input);
});

test('future versions and incomplete versioned files are rejected before writes', () => {
  const { store, db, writes } = setup();
  const file = JSON.parse(store.exportData(db.mangaData));
  for (const patch of [{ schemaVersion: 2 }, { xpFormulaVersion: 2 }, { schemaVersion: null }, { history: undefined }])
    assert.throws(() => store.parseBackup(JSON.stringify({ ...file, ...patch })));
  assert.equal(writes.length, 0);
});

function mixedLibrary() {
  const one = 'https://sakuramangas.org/obras/one-piece/';
  const urek = 'https://toonlivre.net/torre-de-deus-urek-mazino/';
  const witch = 'https://sakuramangas.org/obras/witchriv/';
  const chapters = ['1182','1186','1185','1184','1183','1190','1189','1188','1187','69','68','67'];
  return {
    mangas: [
      { id: 'one', title: 'One Piece', url: one, lastChapterUrl: urek + '69', lastChapterRead: '67' },
      { id: 'urek', title: 'Urek Mazino', url: urek, lastChapterRead: '64', rating: 'BRABISSIMO', status: 'lido' },
      { id: 'witch', title: 'WITCHRIV', url: witch }
    ],
    history: [
      { id: 'mixed', mangaId: 'one', title: 'One Piece', url: urek + '69', chapters,
        firstChapter: '1182', lastChapter: '67', chapter: '67', chaptersCount: 12, readAt: '2026-08-19T01:35:00Z' },
      { id: 'valid', mangaId: 'one', title: 'One Piece', url: one + '1181/', chapter: '1181', readAt: '2026-08-19T01:34:00Z' },
      { id: 'mixed2', mangaId: 'one', title: 'One Piece', url: witch + '25/', chapter: '25', readAt: '2026-05-25T23:12:00Z' }
    ],
    sites: [], settings: {}
  };
}

test('a stale last chapter URL cannot override the registered series in either library order', () => {
  const { ctx } = setup();
  const { mangas } = mixedLibrary();
  const url = mangas[0].lastChapterUrl;
  for (const order of [mangas, [...mangas].reverse()])
    assert.equal(ctx.SiteAdapters.findMangaMatch(order, url, 'One Piece').id, 'urek');
});

test('compaction isolates mismatched URLs and retains all XP', async () => {
  const { store, xp } = setup();
  store.data = mixedLibrary();
  const before = xp.calculateReaderScore(store.data.history).totalXP;
  await store.compactLegacyHistory();
  assert.equal(store.data.history.length, 3);
  assert.equal(xp.calculateReaderScore(store.data.history).totalXP, before);
});

test('a legitimate reread from chapter 1190 to 67 is not a conflict', () => {
  const { ctx } = setup();
  const { mangas, history } = mixedLibrary();
  const first = { ...history[0], url: mangas[0].url + '67/' };
  assert.equal(ctx.SiteAdapters.isSameManga(first, history[1], ctx.SiteAdapters.seriesIndex(mangas)), true);
  assert.equal(ctx.SiteAdapters.isSameManga(history[0], history[1], ctx.SiteAdapters.seriesIndex(mangas)), false);
});

test('mixed backup warns without assigning 67 or 69 to Urek in either import mode', async () => {
  for (const mode of ['merge', 'replace']) {
    const { db, store, plan, engine, xp } = setup();
    db.mangaData = mixedLibrary();
    const expectedXP = xp.calculateReaderScore(db.mangaData.history, db.mangaData.mangas).totalXP;
    const preview = await plan(db.mangaData);
    assert.equal(preview.conflicts.length, 2);
    assert.equal(preview.conflicts[0].linkedTitle, 'Urek Mazino');
    await engine.apply(preview, mode);
    await store.loadData();
    const result = store.parseBackup(store.exportData()).data;
    const urek = result.mangas.find(m => m.id === 'urek');
    assert.equal(urek.lastChapterRead, '64');
    assert.equal(urek.status, 'lido');
    assert.equal(urek.rating, 'BRABISSIMO');
    assert.equal(result.history.length, 3);
    assert.equal(xp.calculateReaderScore(result.history, result.mangas).totalXP, expectedXP);
  }
});

test('a new reading never extends a session with a conflicting series link', async () => {
  const { store } = setup();
  store.data = mixedLibrary();
  await store.addToHistory({ mangaId: 'one', title: 'One Piece', chapter: '1191',
    url: store.data.mangas[0].url + '1191/', readAt: '2026-08-19T01:36:00Z' });
  assert.equal(store.data.history.length, 4);
  assert.equal(store.data.history[1].chaptersCount, 12);
  assert.equal(store.data.history[0].chapter, '1191');
});

test('review links a foreign URL without accepting isolated numbers or filling missing chapters', async () => {
  const { db, engine, store, review, xp } = setup();
  db.mangaData = mixedLibrary();
  db.mangaData.mangas[1].reviewLimit = 70;
  db.mangaData.history.push({
    mangaId: 'urek', title: 'Urek Mazino', chapters: ['47','158','246','64'],
    chapter: '64', readAt: '2026-06-29T02:19:36Z'
  });
  const snapshot = await engine.snapshot();
  const issues = review.scan(snapshot);
  const one = issues.find(i => i.manga.id === 'one');
  const urek = issues.find(i => i.manga.id === 'urek');
  assert.equal(one.candidate, 1190);
  assert.equal(urek.candidate, 69);
  assert.ok(urek.gaps.includes('65–66'));
  assert.equal(urek.outside.join(','), '158,246');
  assert.throws(() => review.resolve(snapshot, urek, 158), /limit/);
  assert.equal(snapshot.mangas[1].lastChapterRead, '64');
  const next = review.resolve(review.resolve(snapshot, one, 1190), urek, 69);
  await engine.saveVerified(snapshot, next, true);
  assert.equal(db.preReviewBackup.data.mangas[1].lastChapterRead, '64');
  await store.loadData();
  const result = store.parseBackup(store.exportData()).data;
  assert.equal(result.mangas[0].lastChapterRead, '1190');
  assert.equal(result.mangas[1].lastChapterRead, '69');
  assert.equal(result.mangas[1].status, 'lido');
  assert.equal(result.history.length, snapshot.history.length);
  assert.equal(xp.calculateReaderScore(result.history, result.mangas).totalXP,
    xp.calculateReaderScore(snapshot.history, snapshot.mangas).totalXP);
  assert.ok(review.scan(result).filter(i => ['one','urek'].includes(i.manga.id)).every(i => i.reviewed));
});

test('keeping a reread survives reload and a later reading supersedes that decision', async () => {
  const { db, engine, store, review } = setup();
  db.mangaData = mixedLibrary();
  const original = await engine.snapshot();
  const one = review.scan(original).find(i => i.manga.id === 'one');
  db.mangaData = review.resolve(original, one, 67);
  await store.loadData();
  assert.equal(store.data.mangas[0].lastChapterRead, '67');
  await store.addToHistory({ mangaId: 'one', chapter: '68', title: 'One Piece', readAt: '2026-08-20T01:00:00Z' });
  assert.equal(store.data.mangas[0].lastChapterRead, '68');
});

function dialogFixture(ctx) {
  const make = tag => ({
    tag, children: [], append(x) { this.children.push(x); }, replaceChildren() { this.children = []; },
    setAttribute(k,v) { this[k] = v; }, showModal() { this.open = true; }, close() { this.open = false; }
  });
  const html = fs.readFileSync(path.join(__dirname, '../manager.html'), 'utf8');
  const nodes = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], make()]));
  ctx.document = { createElement: make, getElementById: id => nodes[id] };
  ctx.I18n = { isEn: () => false };
  const source = fs.readFileSync(path.join(__dirname, '../js/progressDialog.js'), 'utf8');
  const dialog = vm.runInContext(source + ';ProgressDialog', ctx);
  dialog.init({ showNotification() {}, downloadFile() {}, getExportTimestamp: () => 'test' });
  dialog.refresh();
  return { nodes, dialog };
}

function chooseKeep(card) {
  const [limit, choice] = card.children[1].children.map(label => label.children[0]);
  choice.value = 'keep';
  choice.onchange();
  return { limit, choice };
}

test('review queue keeps only unresolved cards and stays hidden after save and reload', async () => {
  const { db, store, ctx, xp } = setup();
  db.mangaData.mangas = ['A','B','C','D'].map(id => ({ id, title: id, lastChapterRead: '5' }));
  db.mangaData.history = db.mangaData.mangas.map(m => ({
    mangaId: m.id, title: m.title, chapters: ['1','3','5'], chapter: '5', readAt: '2026-02-01T12:00:00Z'
  }));
  await store.loadData();
  const score = xp.calculateReaderScore(store.data.history).totalXP;
  const { nodes, dialog } = dialogFixture(ctx);
  assert.match(nodes.reviewQuestion.textContent, /^4 obras/);
  await nodes.reviewOpen.onclick();
  const first = nodes.reviewList.children[0];
  const { limit, choice } = chooseKeep(first);
  limit.value = '70';
  limit.oninput();
  assert.equal(choice.value, 'keep');
  assert.equal(nodes.reviewSave.disabled, false);
  await nodes.reviewSave.onclick();
  assert.equal(db.mangaData.mangas[0].reviewLimit, 70);
  assert.match(nodes.reviewQuestion.textContent, /^3 obras/);
  await nodes.reviewOpen.onclick();
  assert.equal(nodes.reviewList.children.length, 3);
  nodes.reviewList.children.forEach(chooseKeep);
  await nodes.reviewSave.onclick();
  assert.equal(nodes.reviewBanner.hidden, true);
  await store.loadData();
  dialog.refresh();
  await nodes.reviewOpen.onclick();
  assert.equal(nodes.progressDialog.open, false);
  assert.equal(nodes.reviewList.children.length, 0);
  assert.equal(xp.calculateReaderScore(store.data.history).totalXP, score);
  await store.addToHistory({ mangaId: 'A', title: 'A', chapter: '6', readAt: '2026-02-02T12:00:00Z' });
  dialog.refresh();
  assert.equal(nodes.reviewBanner.hidden, true);
  await store.addToHistory({ mangaId: 'A', title: 'A', chapter: '8', readAt: '2026-02-03T12:00:00Z' });
  dialog.refresh();
  assert.equal(nodes.reviewBanner.hidden, false);
  assert.match(nodes.reviewQuestion.textContent, /^1 obra /);
});

test('confirming one range leaves the other pending through JSON export and reload', async () => {
  const { db, store, ctx, review } = setup();
  db.mangaData.history = [{ mangaId: 'a', title: 'Volume A', chapters: ['1','4','6'], chapter: '6', readAt: '2026-02-01T12:00:00Z' }];
  await store.loadData();
  const { nodes } = dialogFixture(ctx);
  await nodes.reviewOpen.onclick();
  const ranges = nodes.reviewList.children[0].children[0].children.find(c => c.className === 'gap-actions');
  ranges.children[0].onclick();
  assert.equal(nodes.reviewSave.disabled, false);
  await nodes.reviewSave.onclick();
  const restored = store.parseBackup(store.exportData()).data;
  assert.equal(restored.mangas[0].confirmedGaps, '2–3');
  assert.equal(restored.mangas[0].lastChapterRead, '6');
  assert.equal(review.scan(restored)[0].gaps.join(','), '5');
});

test('first mark thresholds respect previous progress and existing history', () => {
  const { origin } = setup();
  const manga = { id: 'a', title: 'Test' };
  for (const [n, tier] of [[14,0],[15,15],[29,15],[30,30],[49,30],[50,50],[1090,50],[5001,0]])
    assert.equal(origin.tier({}, manga, n), tier);
  assert.equal(origin.tier({}, { ...manga, lastChapterRead: '2' }, 50), 0);
  assert.equal(origin.tier({ history: [{ mangaId: 'a' }] }, manga, 50), 0);
  assert.equal(origin.tier({ history: [{ title: ' TEST ' }] }, manga, 50), 0);
});

test('bookmark survives next read, JSON, pruning and merge without reading XP', async () => {
  const { store, xp, engine, origin } = setup();
  store.data = { mangas: [], history: [], sites: [], settings: {} };
  const manga = await store.addManga({ title: 'Test', url: 'https://example.org/test/70' },
    { chapter: '70', origin: 'checkpoint' });
  const data = store.data;
  assert.equal(manga.lastChapterRead, '70');
  assert.equal(xp.checkpointCount(data), 70);
  assert.equal(xp.calculateReaderScore(data.history).readXP, 0);
  assert.equal(xp.scoringHistory(data).length, 0);
  await store.addToHistory({ mangaId: manga.id, title: manga.title, chapter: '71', readAt: new Date().toISOString() });
  assert.equal(xp.getReadingCounts(data.history).totalCount, 1);
  assert.equal(origin.reviewRows(data).filter(r => !r.item.origin).length, 0);
  xp.limitHistory(data, 1);
  const parsed = store.parseBackup(store.exportData()).data;
  assert.equal(xp.checkpointCount(parsed), 70);
  assert.equal(parsed.mangas[0].lastChapterRead, '71');
  const old = structuredClone(parsed);
  delete old.history.find(r => r.origin).origin;
  for (const merged of [engine.merge(old, parsed), engine.merge(parsed, old)]) {
    assert.equal(xp.checkpointCount(merged), 70);
    assert.equal(xp.getReadingCounts(xp.scoringHistory(merged)).totalCount, 1);
  }
});

test('real marathon counts chapters once and stays confirmed', () => {
  const { xp, origin } = setup();
  const data = {};
  origin.record(data, { title: 'Test', id: 'a' }, '50.5', '', 'read');
  assert.equal(xp.getReadingCounts(data.history).totalCount, 51);
  assert.ok(xp.calculateReaderScore(data.history).readXP > 0);
  assert.equal(origin.reviewRows(data).filter(r => !r.item.origin).length, 0);
});

test('only days above 50 prompt for review and decisions are per session', () => {
  const { xp, origin } = setup();
  const row = n => ({ readAt: '2024-03-03T15:00:00Z', chaptersCount: n });
  const data = { history: [row(20), row(30), { ...row(10), readAt: '2024-03-04T15:00:00Z' }] };
  assert.equal(origin.reviewRows(data).length, 0);
  data.history[0].chaptersCount++;
  assert.equal(origin.reviewRows(data).length, 2);
  data.history[0].origin = 'read';
  data.history[1].origin = 'checkpoint';
  assert.equal(origin.reviewRows(data).filter(r => !r.item.origin).length, 0);
  assert.equal(xp.getReadingCounts(xp.scoringHistory(data)).totalCount, 31);
});
