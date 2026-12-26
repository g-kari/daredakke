import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordSearch, searchPeople } from '../src/domain/search.ts';

// Synthetic strings only. NFC canonical equivalence does not infer person identity.
for (const [name, query, value] of [
  ['composed Japanese query', 'がく', 'か\u3099く'],
  ['decomposed Japanese query', 'か\u3099く', 'がく'],
  ['composed accented query with case difference', 'CAFÉ', 'Cafe\u0301'],
  ['decomposed accented query with case difference', 'Cafe\u0301', 'CAFÉ'],
]) {
  test(name + ' matches canonical-equivalent text', () => {
    assert.equal(createRecordSearch(query).matches([value]), true);
  });
}

test('people search combines canonical-equivalent terms across a person and linked account', () => {
  const person = (id, name) => ({ id, name, aliases: [], tags: [], notes: '', color: '#4f5fcb' });
  const account = (id, personId, service, label, url, key) => ({ id, personId, service, label, url, key });
  const data = {
    people: [person('p1', 'か\u3099く'), person('p2', 'がく'), person('p3', 'Other')],
    accounts: [
      account('a1', 'p1', 'X', 'Cafe\u0301', 'https://x.com/fixture_one', 'X:fixture_one'),
      account('a2', 'p2', 'X', 'different', 'https://x.com/fixture_two', 'X:fixture_two'),
      account('a3', 'p3', 'X', 'CAFÉ', 'https://x.com/fixture_three', 'X:fixture_three'),
    ],
  };
  const snapshot = structuredClone(data);
  const search = createRecordSearch('　がく  CAFÉ　');
  assert.deepEqual(searchPeople(data, search, 'X').map(value => value.id), ['p1']);
  assert.deepEqual(searchPeople(data, search, 'Discord'), []);
  assert.deepEqual(data, snapshot, 'search never changes recorded names, IDs or account links');
});

test('literal punctuation, compatibility distinctions and accents remain significant', () => {
  for (const [query, value] of [
    ['[a]', 'a'], ['a.b', 'axb'], ['Ａ', 'A'], ['ffi', 'ﬃ'],
    ['か', 'が'], ['カ', 'ｶ'], ['cafe', 'café'],
  ]) assert.equal(createRecordSearch(query).matches([value]), false, query);
  assert.equal(createRecordSearch('[a] CAFÉ').matches(['[A]', 'Café']), true);
  assert.equal(createRecordSearch('　\t\n').hasTerms, false);
});
