const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

test('reader follows explicit clicks across chapters even with an older reread', async () => {
  const base = 'https://sakuramangas.org/obras/tensei-shitara-slime-datta-ken/';
  const manga = { id: 'm', title: 'Tensei Shitara Slime Datta Ken', url: base, lastChapterRead: '142' };
  let data = {
    mangas: [manga], sites: [{ url: 'https://sakuramangas.org/' }], settings: {},
    history: [{ mangaId: 'm', chapters: ['144', '143', '142', '141'], readAt: '2026-09-01' }]
  };
  const nodes = {};
  const element = () => ({
    innerText: '', style: {}, setAttribute() {}, querySelector: () => null,
    addEventListener(name, fn) { this[name] = fn; },
    appendChild(child) { nodes[child.id] = child; child.isConnected = true; },
    set innerHTML(html) {
      for (const [, id] of html.matchAll(/id="([^"]+)"/g)) nodes[id] = element();
    }
  });
  const document = {
    title: 'Ler Capítulo 142 Tensei', body: element(), head: element(),
    createElement: element, getElementById: id => nodes[id], querySelector: () => null
  };
  const window = { location: { href: base + '142/' }, addEventListener() {} };
  let poll, start, writes = 0;
  const chrome = {
    runtime: { id: 'tracker', onMessage: { addListener() {} }, sendMessage: async () => {} },
    storage: { local: {
      get: async () => ({ mangaData: structuredClone(data) }),
      set: async value => { data = value.mangaData; writes++; }
    } }
  };
  const context = vm.createContext({
    document, window, chrome, URL, console,
    setTimeout(fn) { start ??= fn; }, setInterval(fn) { poll = fn; }
  });
  for (const file of ['core/siteAdapters', 'core/xpCalculator', 'content'])
    vm.runInContext(readFileSync(join(__dirname, '../js', file + '.js'), 'utf8'), context);
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const click = () => nodes.mtFabButton.click({ preventDefault() {}, stopPropagation() {} });
  start();
  await tick();
  assert.equal(nodes.mtFabButton.className, 'fab-read');
  window.location.href = base + '143/';
  poll();
  await tick();
  assert.equal(nodes.mtFabButton.className, 'fab-unread');
  assert.equal(nodes.mtFabChapterText.textContent, '142');
  assert.equal(nodes.mtTooltipCurrentCap.textContent, 'Cap. 143');
  assert.equal(writes, 0);
  click();
  await tick();
  assert.equal(nodes.mtFabButton.className, 'fab-read');
  assert.equal(nodes.mtFabChapterText.textContent, '143');
  assert.equal(data.mangas[0].lastChapterRead, '143');
  click();
  await tick();
  assert.equal(writes, 1);
  window.location.href = base + '144/';
  delete nodes.mtFabContainer;
  poll();
  await tick();
  assert.equal(nodes.mtFabContainer.style.display, 'block');
  assert.equal(nodes.mtFabButton.className, 'fab-unread');
  assert.equal(nodes.mtFabChapterText.textContent, '143');
  assert.equal(writes, 1);
});
