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

test('community replaces separate club and message navigation and opens only the selected view', async () => {
  await renderShell();
  assert.ok(host.querySelector('aside a[href="/community"]'));
  assert.equal(host.querySelector('a[href="/clubs"], a[href="/chat"]'), null);
  const params = new URLSearchParams();
  const { CommunityHub } = load('app/components/community-hub.tsx', {
    'next/navigation': { useSearchParams: () => params },
    './social': { Community: () => 'feed content', Chat: () => 'messages content' },
    './play': { Clubs: () => 'clubs content' },
  });
  let previousPanel;
  for (const tab of ['feed', 'clubs', 'messages', 'unknown']) {
    params.set('tab', tab);
    await act(async () => root.render(React.createElement(CommunityHub, { userId: 'test' })));
    const panel = host.querySelector('.community-entry');
    assert.ok(panel);
    assert.notEqual(panel, previousPanel);
    previousPanel = panel;
    const active = tab === 'unknown' ? 'feed' : tab;
    const current = host.querySelector('nav a[aria-current="page"]');
    assert.equal(current.getAttribute('href'), active === 'feed' ? '/community' : '/community?tab=' + active);
    assert.equal(host.textContent, 'FeedClubsMessages' + active + ' content');
  }
});

test('web navigation keeps Notification and omits hidden sections', async () => {
  await renderShell();
  for (const menu of host.querySelectorAll('.pc-nav')) {
    assert.equal(menu.querySelector('a[href="/notifications"]').textContent, 'Notification');
    assert.equal(menu.querySelector('a[href="/rewards"], a[href="/import"], a[href="/practice"], a[href="/play"], a[href="/territory"]'), null);
  }
});

test('dashboard chart and level gauge preserve weekly totals and accessible XP progress', async () => {
  const { DashboardView } = load('app/components/dashboard.tsx', {
    './data': { km: value => value / 1000 },
    '@/lib/activities': { statusLabel: value => value },
  });
  const dashboard = {
    balances: { xp: 620, coins: 40 },
    totals: { moving_seconds: 8100, distance_m: 18400, activities: 5 },
    weeks: [2, 3].map(distance_km => ({ week_start: '2026-11-02', distance_km })),
  };
  await act(async () => root.render(React.createElement(DashboardView, { name: 'Alex', dashboard, recent: [] })));
  assert.equal(host.querySelector('.chart-card circle title').textContent, '2026-11-02: 5.00 verified km');
  assert.equal(host.querySelector('.level-label').textContent, 'Level 2');
  const progress = host.querySelector('progress[aria-label="Progress to level 3"]');
  assert.equal(progress.value, 120);
  assert.equal(progress.max, 500);
});

test('weekly analytics fills inactive weeks and starts a new week at Monday midnight in Manila', () => {
  const { weeklySeries } = load('app/components/weekly-activity.tsx', { './data': shellData });
  const now = Date.parse('2026-12-20T16:00:00Z');
  const weeks = weeklySeries([{ week_start: '2026-12-07', activities: 2, distance_km: 5, active_minutes: 45 }], now);
  assert.equal(weeks.length, 12);
  assert.equal(weeks.at(-1).date, '2026-12-21');
  assert.equal(weeks.at(-2).activities, 0);
  assert.equal(weeks.at(-3).distance_km, 5);
  assert.equal(weeklySeries([], now - 1).at(-1).date, '2026-12-14');
});

test('weekly chart keeps pending counts separate and supports metric and week selection', async () => {
  const { WeeklyActivity, weeklySeries } = load('app/components/weekly-activity.tsx', {
    './data': { km: m => m / 1000 },
  });
  const data = { totals: { activities: 0, distance_m: 0 }, pending: 3, weeks: [] };
  await act(async () => root.render(React.createElement(WeeklyActivity, { data })));
  assert.match(host.textContent, /0 \/ 12active weeks/);
  assert.match(host.textContent, /3 pending or flagged across all types/);
  data.weeks = [{ week_start: weeklySeries([]).at(-1).date, activities: 2, active_minutes: 45, distance_km: 5 }];
  await act(async () => root.render(React.createElement(WeeklyActivity, { data })));
  assert.match(host.textContent, /1 \/ 12active weeks/);
  assert.match(host.textContent, /5.00 km/);
  const line = host.querySelector('.weekly-line polyline');
  assert.equal(line.getAttribute('points').split(' ').length, 12);
  assert.match(line.getAttribute('points'), /10\.5,100 11\.5,0$/);
  assert.equal(host.querySelectorAll('.week-point').length, 12);
  await click(host.querySelectorAll('.weekly-heading button')[1]);
  await click(host.querySelectorAll('.week-column')[11]);
  assert.match(host.querySelector('.weekly-summary').textContent, /Week of .*45.0 min/);
  await click(host.querySelectorAll('.weekly-heading button')[2]);
  assert.match(host.querySelector('.weekly-summary').textContent, /2 sessions/);
});

test('Analytics sample mode shows trends separately and restores account data', async () => {
  const data = { totals: { distance_m: 0, activities: 0 }, pending: 2, weeks: [], bests: [] };
  const mode = load('app/components/sample-mode.tsx');
  const { Analytics } = load('app/components/overview.tsx', {
    './sample-mode': mode,
    './data': { ...shellData, Feedback: () => null, useAction: () => ({}),
      useData: () => ({ data }), km: value => value / 1000 },
    './dashboard': {}, '../(member)/loading': {},
  });
  await act(async () => root.render(React.createElement(mode.SampleModeProvider, null, React.createElement(Analytics))));
  const toggle = host.querySelector('.toolbar button');
  assert.equal(toggle.textContent, 'Show sample data');
  await click(toggle);
  assert.match(host.querySelector('[role="status"]').textContent, /Sample data/);
  assert.equal(host.querySelector('.toolbar select').value, 'ride');
  assert.equal(host.querySelectorAll('.analytics-trends svg').length, 1);
  assert.match(host.textContent, /1 \/ 12active weeks/);
  assert.match(host.querySelector('.weekly-summary').textContent, /167.00 km/);
  await click(host.querySelectorAll('.weekly-heading button')[1]);
  assert.match(host.querySelector('.weekly-summary').textContent, /402.0 min/);
  await click(host.querySelectorAll('.weekly-heading button')[2]);
  assert.match(host.querySelector('.weekly-summary').textContent, /1 session /);
  assert.equal(host.querySelector('.analytics-insight'), null);
  assert.equal(toggle.textContent, 'Show my data');
  await click(toggle);
  assert.match(host.textContent, /0 \/ 12active weeks/);
  assert.match(host.textContent, /2 pending or flagged/);
  assert.equal(data.weeks.length, 0);
});

test('only the sample owner sees the same ride on Overview and Analytics with a shared opt-out', async () => {
  const mode = load('app/components/sample-mode.tsx');
  const dashboard = { totals: { distance_m: 0, activities: 0, moving_seconds: 0 },
    balances: { xp: 0, coins: 0 }, pending: 0, weeks: [], bests: [] };
  const { Overview, Analytics } = load('app/components/overview.tsx', {
    './sample-mode': mode, '../(member)/loading': {},
    '@/lib/activities': { statusLabel: v => v },
    './data': { ...shellData, Feedback: () => null, useAction: () => ({}),
      useData: key => ({ data: key === 'overview' ? { dashboard, recent: [] } : { ...dashboard, empty: true } }),
      km: v => v / 1000 },
  });
  for (const page of [Overview, Analytics]) {
    await act(async () => root.render(React.createElement(page, { name: 'Alex' })));
    assert.doesNotMatch(host.textContent, /sample data|167 km|167.00 km|Show my data/i);
    assert.equal(host.querySelector('.recent-row, .toolbar button, .dashboard-heading button'), null);
  }
  const show = async page => act(async () => root.render(React.createElement(mode.SampleModeProvider, null,
    React.createElement(page, { name: 'Alex' }))));
  await show(Overview);
  assert.match(host.querySelector('.recent-row').textContent, /Cycling.*6 h 42 min.*167 km/);
  assert.match(host.querySelector('.dashboard-stats').textContent, /167 km.*6h 42m/);
  await show(Analytics);
  assert.match(host.querySelector('.weekly-summary').textContent, /167.00 km/);
  await click(host.querySelector('.toolbar button'));
  await show(Overview);
  assert.equal(host.querySelector('.recent-row'), null);
  assert.equal(host.querySelector('.dashboard-heading button').textContent, 'Show sample data');
  await click(host.querySelector('.dashboard-heading button'));
  await show(Analytics);
  assert.equal(host.querySelector('.toolbar button').textContent, 'Show my data');
});

test('member layout enables sample mode only for the configured verified email', async () => {
  const previous = process.env.PACECLUB_SAMPLE_OWNER_EMAIL;
  const user = { id: 'one', email: 'owner@example.com', email_confirmed_at: '2026-01-01' };
  const provider = () => null;
  const Layout = load('app/(member)/layout.tsx', {
    '@/lib/account': { loadAccount: async () => ({
      user, profile: { display_name: 'Alex', is_active: true }, complete: true,
      supabase: { rpc: async () => ({ data: 'moderator' }) },
    }) },
    '../components/sample-mode': { SampleModeProvider: provider },
    '../components/app-shell': { AppShell: () => null },
  }).default;
  const enabled = async () => (await Layout({ children: 'page' })).props.children.type === provider;
  try {
    delete process.env.PACECLUB_SAMPLE_OWNER_EMAIL;
    assert.equal(await enabled(), false);
    process.env.PACECLUB_SAMPLE_OWNER_EMAIL = 'Owner@example.com';
    assert.equal(await enabled(), true);
    user.email_confirmed_at = null;
    assert.equal(await enabled(), false);
    user.email_confirmed_at = '2026-01-01';
    user.id = 'two';
    user.email = 'new@example.com';
    assert.equal(await enabled(), false);
  } finally {
    if (previous === undefined) delete process.env.PACECLUB_SAMPLE_OWNER_EMAIL;
    else process.env.PACECLUB_SAMPLE_OWNER_EMAIL = previous;
  }
});

test('profile upload updates the shared photo in the sidebar, drawer and top bar', async () => {
  const shared = load('app/components/profile-photo.tsx');
  const paths = [];
  const client = {
    storage: { from: () => ({
      createSignedUrl: async path => {
        paths.push(path);
        return { data: { signedUrl: '/photo/' + path } };
      },
      upload: async () => ({}),
    }) },
    from: () => ({
      update() { return this; }, eq() { return this; }, select() { return this; },
      single: async () => ({}),
    }),
  };
  const Shell = load('app/components/app-shell.tsx', {
    './profile-photo': shared, './data': { ...shellData, db: () => client },
  }).AppShell;
  const Panel = load('app/account-panel.tsx', {
    './components/profile-photo': shared,
    'next/navigation': { useRouter: () => ({ refresh() {} }) },
    '@/lib/supabase/browser': { browserClient: () => client },
    sonner: { toast: { loading() {}, success() {}, error() {} } },
  }).default;
  const user = { id: 'alex', name: 'Alex Runner', avatarPath: 'alex/old.png', clan: 1 };
  await act(async () => root.render(React.createElement(Shell, { user, preview: true },
    React.createElement(Panel, { signedIn: true, profilePage: true, initialError: '',
      profile: { id: user.id, display_name: user.name, avatar_path: user.avatarPath, is_active: true, clan_id: 1 },
    }))));
  const photos = () => [...host.querySelectorAll('.profile-initial img, .topbar-avatar img, .profile-photo img')];
  assert.equal(photos().length, 4);
  assert.deepEqual(paths, [user.avatarPath]);
  const picker = host.querySelector('input[type=file]');
  Object.defineProperty(picker, 'files', { value: [new window.File(['data'], 'ride.png', { type: 'image/png' })] });
  await act(async () => picker.dispatchEvent(new window.Event('change', { bubbles: true })));
  assert.equal(paths.length, 2);
  assert.notEqual(paths[1], user.avatarPath);
  assert.deepEqual(photos().map(img => img.getAttribute('src')), Array(4).fill('/photo/' + paths[1]));
  await act(async () => photos()[0].dispatchEvent(new window.Event('error')));
  assert.equal(photos().length, 0);
  assert.equal(host.querySelector('.topbar-avatar').textContent, 'AR');
});
