import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRecordSearch, searchPeople } from '../src/domain/search.ts';

const source = fs.readFileSync(new URL('../src/app.tsx', import.meta.url), 'utf8');
const data = () => ({
  people: [{ id: 'one', name: 'Synthetic person', aliases: [], tags: [], notes: '' }],
  accounts: [{ personId: 'one', service: 'X', label: 'Synthetic', url: 'https://example.invalid/profile' }],
});
function harness(query = 'missing', serviceFilter = 'all', records = data()) {
  const calls = [];
  const c = {
    data: records, query, serviceFilter, tab: 'people', busy: false, state: { data: records, undo: [{ label: 'fixture' }] },
    namespace: 'fixture-A', namespaceRef: { current: 'fixture-A' }, sessionPending: { current: false },
    personDraft: null, accountDraft: null, importOpen: false, exportOpen: false, confirmation: null, discard: null,
    searchInput: { current: { focus: () => calls.push('focus') } },
    setQuery: value => { c.query = value; calls.push(['query', value]); },
    setServiceFilter: value => { c.serviceFilter = value; calls.push(['service', value]); },
  };
  const refresh = () => { c.filteredPeople = searchPeople(c.data, createRecordSearch(c.query), c.serviceFilter); };
  const run = () => {
    refresh();
    const start = source.indexOf('  function clearPeopleFilters() {');
    const end = source.indexOf('\n  function ', start + 1);
    assert.ok(start >= 0 && end > start, 'people filter reset callback must exist');
    new Function(...Object.keys(c), source.slice(start, end) + '; clearPeopleFilters();')(...Object.values(c));
  };
  refresh(); return { c, calls, run, refresh };
}
for (const [query, service] of [['missing','all'], ['', 'Discord'], ['Synthetic', 'VRChat']]) {
  test('people recovery clears both filters and focuses search: ' + JSON.stringify([query,service]), () => {
    const h = harness(query, service), before = structuredClone(h.c.state);
    assert.equal(h.c.filteredPeople.length, 0);
    h.run(); assert.deepEqual(h.calls, [['query',''],['service','all'],'focus']);
    h.refresh(); assert.equal(h.c.filteredPeople.length, 1); assert.deepEqual(h.c.state,before);
    h.run(); assert.equal(h.calls.length, 3, 'repeated action must not mutate filters after recovery');
  });
}
test('truly empty data remains onboarding with active filters', () => {
  const h = harness('missing','X',{people:[],accounts:[]});
  h.run(); assert.deepEqual(h.calls, []);
});
test('visible record is not reset by an obsolete action', () => {
  const h = harness('Synthetic', 'X'); h.run(); assert.deepEqual(h.calls, []);
});
for (const guard of ['busy','sessionPending','state','namespace','changed namespace','tab','personDraft','accountDraft','importOpen','exportOpen','confirmation','discard']) {
  test(guard + ' prevents filter reset', () => {
    const h = harness('missing','VRChat'), before = structuredClone(h.c.data);
    if (guard === 'sessionPending') h.c.sessionPending.current = true;
    else if (guard === 'changed namespace') h.c.namespaceRef.current = 'fixture-B';
    else if (guard === 'state' || guard === 'namespace') h.c[guard] = null;
    else if (guard === 'tab') h.c.tab = 'unresolved';
    else h.c[guard] = true;
    h.run(); assert.deepEqual(h.calls, []); assert.deepEqual(h.c.data, before);
    assert.equal(h.c.query, 'missing'); assert.equal(h.c.serviceFilter, 'VRChat');
  });
}
test('people-only empty recovery distinguishes data count from search result and reuses existing list', () => {
  const sidebar = source.slice(source.indexOf('className="sidebar-empty"'), source.indexOf('</aside>}',source.indexOf('className="sidebar-empty"')));
  assert.match(source, /state && !filteredPeople\.length/);
  assert.match(sidebar, /data\.people\.length \? '一致する人がいません' : '人の記録はまだありません'/);
  assert.match(sidebar, /tab === 'people' && data\.people\.length > 0 && <Button[^>]*onClick=\{clearPeopleFilters\}/);
  assert.match(source, /data\.people\.length \? '条件に合う人がいません' : '覚えておきたい人を追加'/);
});
