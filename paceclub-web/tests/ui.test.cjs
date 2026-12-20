const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const React = require('react');
const { act } = React;
const project = path.resolve(__dirname, '..');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement; global.Node = dom.window.Node;
global.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = require('react-dom/client');
// JSDOM does not implement the native dialog lifecycle. Model only its events;
// browser focus trapping and responsive geometry remain manual checks.
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
dom.window.HTMLDialogElement.prototype.close = function () { if (this.open) { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')); } };
global.localStorage = dom.window.localStorage;
const Link = React.forwardRef(function Link({ href, children, ...props }, ref) {
  return React.createElement('a', { ...props, href, ref }, children);
});
function load(file, overrides = {}) {
  const cache = new Map();
  const mocks = { 'next/link': { __esModule: true, default: Link }, 'next/navigation': { usePathname: () => '/home' }, ...overrides };
  function read(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    const mod = new Module(filename, module); mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename)); cache.set(filename, mod);
    const original = mod.require.bind(mod);
    mod.require = spec => {
      if (Object.hasOwn(mocks, spec)) return mocks[spec];
      if (spec.startsWith('.') || spec.startsWith('@/')) {
        const base = spec.startsWith('@/') ? path.join(project, spec.slice(2)) : path.resolve(path.dirname(filename), spec);
        const candidate = [base, base + '.tsx', base + '.ts'].find(p => fs.existsSync(p) && fs.statSync(p).isFile());
        if (candidate && /\.tsx?$/.test(candidate)) return read(candidate);
      }
      return original(spec);
    };
    mod._compile(code, filename); return mod.exports;
  }
  return read(path.join(project, file));
}
const shellData = { useData: () => ({ data: null, error: '', busy: false, reload() {} }), checked: x => x.data, db() { throw Error('Unexpected database request'); }, rpc() { throw Error('Unexpected RPC'); } };
const { AppShell } = load('app/components/app-shell.tsx', { './data': shellData });
let root, host;
test.beforeEach(() => { document.body.innerHTML = '<div id="test-root"></div>'; localStorage.clear(); host = document.getElementById('test-root'); root = createRoot(host); });
test.afterEach(async () => { await act(async () => root.unmount()); });
async function renderShell() { await act(async () => root.render(React.createElement(AppShell, { preview: true, user: { id: 'test', name: 'Test Athlete', clan: 1 } }, React.createElement('p', null, 'Page content')))); }
async function click(element) { assert.ok(element); await act(async () => element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))); }
async function pointer(element, type, relatedTarget) {
  const event = new dom.window.MouseEvent(type, { bubbles: true, relatedTarget }); Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  await act(async () => element.dispatchEvent(event));
}
test('sidebar expands on hover without replacing links and collapses when the pointer leaves', async () => {
  await renderShell(); const sidebar = host.querySelector('aside'); const link = sidebar.querySelector('a[href="/activities"]');
  assert.equal(sidebar.dataset.expanded, 'false');
  await pointer(sidebar, 'pointerover', document.body); assert.equal(sidebar.dataset.expanded, 'true');
  assert.equal(sidebar.querySelector('a[href="/activities"]'), link);
  await pointer(sidebar, 'pointerout', document.body); assert.equal(sidebar.dataset.expanded, 'false');
});
test('pin preference survives remount and the pinned sidebar stays open after pointer exit', async () => {
  await renderShell(); await click(host.querySelector('.desktop-menu-button'));
  assert.equal(localStorage.getItem('paceclub.sidebar.pinned'), 'true');
  await pointer(host.querySelector('aside'), 'pointerout', document.body);
  assert.equal(host.querySelector('aside').dataset.expanded, 'true');
  await act(async () => root.unmount()); root = createRoot(host); await renderShell();
  assert.equal(host.querySelector('.pc-shell').dataset.pinned, 'true');
  await click(host.querySelector('.desktop-menu-button')); assert.equal(host.querySelector('aside').dataset.expanded, 'false');
});
test('keyboard focus opens the rail and Escape closes it with focus returned to its control', async () => {
  await renderShell(); const sidebar = host.querySelector('aside');
  await act(async () => sidebar.querySelector('a[href="/activities"]').focus()); assert.equal(sidebar.dataset.expanded, 'true');
  await pointer(sidebar, 'pointerout', document.body); assert.equal(sidebar.dataset.expanded, 'true');
  await act(async () => document.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.equal(sidebar.dataset.expanded, 'false'); assert.equal(document.activeElement, host.querySelector('.desktop-menu-button'));
});
test('mobile drawer opens and closes with focus returned to the menu button', async () => {
  await renderShell(); const menu = host.querySelector('.mobile-menu-button'); await click(menu);
  assert.equal(host.querySelector('dialog').open, true); assert.equal(menu.getAttribute('aria-expanded'), 'true');
  await click(host.querySelector('.sidebar-close')); assert.equal(host.querySelector('dialog').open, false);
  assert.equal(menu.getAttribute('aria-expanded'), 'false'); assert.equal(document.activeElement, menu);
});
test('changing a conversation clears its draft and resets the history page', async () => {
  const keys = [];
  const data = {
    ...shellData, date: x => x, km: x => x, Feedback: () => null, Photo: () => null,
    useAction: () => ({ busy: false, run: async work => work() }),
    useData: key => {
      keys.push(key);
      return { busy: false, error: '', reload() {}, data: key === 'conversations' ? {
        conversations: [{ id: 'a', type: 'global' }, { id: 'b', type: 'clan', clan_id: 1 }], profiles: [], clubs: [], blocks: [],
      } : Array.from({ length: 30 }, (_, i) => ({ id: String(i), body: 'Message ' + i, sender_id: 'me', created_at: '2026-11-21' })) };
    },
  };
  const { Chat } = load('app/components/social.tsx', { './data': data, './overview': { PageTitle: () => null } });
  await act(async () => root.render(React.createElement(Chat, { userId: 'me' })));
  const conversations = host.querySelectorAll('.conversation-list button'); await click(conversations[0]);
  host.querySelector('textarea[name="body"]').value = 'Draft for the first person';
  await click([...host.querySelectorAll('button')].find(b => b.textContent === 'Older'));
  assert.ok(keys.includes('messages-a-1'));
  await click(host.querySelectorAll('.conversation-list button')[1]);
  assert.equal(host.querySelector('textarea[name="body"]').value, '');
  assert.ok(keys.includes('messages-b-0')); assert.ok(!keys.includes('messages-b-1'));
});
test('failed actions keep a visible error and never emit a success toast; successful retry clears it', async () => {
  const calls = []; const toast = Object.fromEntries(['loading', 'success', 'error'].map(kind => [kind, (...args) => { calls.push([kind, ...args]); return 'toast-1'; }]));
  const { useAction, Feedback } = load('app/components/data.tsx', { sonner: { toast }, '@/lib/supabase/browser': { browserClient() { throw Error('Unexpected database access'); } } });
  let succeed = false;
  function Harness() { const a = useAction(); return React.createElement(React.Fragment, null,
    React.createElement('button', { onClick: () => a.run(async () => { if (!succeed) throw Error('Network unavailable'); }, 'Saved successfully') }, 'Save'), React.createElement(Feedback, { state: a })); }
  await act(async () => root.render(React.createElement(Harness))); await click(host.querySelector('button'));
  assert.match(host.querySelector('[role="alert"]').textContent, /Network unavailable/);
  assert.deepEqual(calls.map(x => x[0]), ['loading', 'error']); succeed = true;
  await click(host.querySelector('button')); assert.equal(host.querySelector('[role="alert"]'), null);
  assert.deepEqual(calls.map(x => x[0]), ['loading', 'error', 'loading', 'success']);
});

for (const withRoute of [false, true]) {
  test('OpenStreetMap displays ' + (withRoute ? 'ownership and GPS route' : 'the zone before activity selection'), async (t) => {
    const previous = global.ResizeObserver;
    global.ResizeObserver = class { observe() {} disconnect() {} };
    const L = require('leaflet');
    const svg = L.Browser.svg;
    L.Browser.svg = true;
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    t.after(() => {
      act(() => root.unmount());
      host.remove();
      L.Browser.svg = svg;
      global.ResizeObserver = previous;
    });
    const data = withRoute ? { segments: [[[16,120],[16.01,120.01]]] } : null;
    const { ActivityMap, RouteMap } = load('app/components/activity-map.tsx', {
      'leaflet/dist/leaflet.css': {},
      './data': { useData: () => ({ data }), Feedback: () => null },
    });
    const zone = { name: 'Park', boundary_geojson: {
      type: 'Polygon', coordinates: [[[120,16],[120.01,16],[120.01,16.01],[120,16.01],[120,16]]],
    }};
    await act(async () => root.render(React.createElement(ActivityMap, {
      zone, userId: 'member', territories: withRoute ? [{ ...zone, owner_id: 'member' }] : [],
      activity: withRoute ? { id: 'run' } : undefined,
    })));
    assert.ok(host.querySelector('img.leaflet-tile[src^="https://tile.openstreetmap.org/"]'), host.textContent);
    assert.ok(host.querySelector('path[stroke="#316942"][fill="none"]'));
    if (withRoute) {
      assert.ok(host.querySelector('path[stroke="#28703c"][fill="none"]'));
      assert.ok(host.querySelector('path[stroke="#1856c4"]'));
      assert.equal(host.querySelectorAll('path[stroke="white"]').length, 2);
      await act(async () => root.render(React.createElement(RouteMap, { route: data })));
      assert.ok(host.querySelector('img.leaflet-tile'));
      assert.ok(host.querySelector('path[stroke="#1856c4"]'));
      assert.equal(host.querySelector('path[stroke="#316942"]'), null);
    }
  });
}

test('profile offers a labeled photo picker and saves only changed names', async (t) => {
  const AccountPanel = load('app/account-panel.tsx', {
    'next/navigation': { useRouter: () => ({}) },
    '@/lib/supabase/browser': { browserClient: () => ({}) },
  }).default;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  t.after(() => { act(() => root.unmount()); host.remove(); });
  await act(async () => root.render(React.createElement(AccountPanel, {
    profilePage: true, signedIn: true, initialError: '', email: 'runner@example.com',
    profile: { display_name: 'Alex', is_active: true, clan_id: 1, avatar_path: null },
  })));
  const picker = host.querySelector('.profile-camera input[type=file]');
  assert.match(picker.labels[0].textContent, /Change profile picture/);
  assert.equal(host.querySelectorAll('input[type=file]').length, 1);
  assert.equal(host.querySelector('form button').disabled, true);
  const name = host.querySelector('form input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(name, 'Robin');
    name.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.equal(host.querySelector('form button').disabled, false);
  assert.ok(!host.textContent.includes('Virtus'));
});
