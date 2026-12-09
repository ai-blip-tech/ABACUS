import assert from 'node:assert/strict';
import test from 'node:test';
import { accountInitial, configuratorAccountReturnPath } from '../lib/configurator-account.ts';

test('the account links back to the current furniture category on its own host', () => {
  assert.equal(configuratorAccountReturnPath('/catalog/configurator/nightstand?lang=ru#model', true), '/catalog/configurator/nightstand?lang=ru#model');
  assert.equal(configuratorAccountReturnPath('/?lang=it', true), '/?lang=it');
  assert.equal(configuratorAccountReturnPath('/catalog/configurator/calia-italia?model=fox-trot-relax', false), '/catalog/configurator/calia-italia?model=fox-trot-relax');
});

test('external addresses and routes outside the active configurator are rejected', () => {
  for (const value of ['https://configurator.norrmobler.ru/', '//elsewhere.test/', '/\\elsewhere.test/', '/\t/elsewhere.test/', '/account', '/catalog/configurator/calia-italia', '/catalog/configurator/unknown', '/catalog/configurator/nightstand/../../admin']) {
    assert.equal(configuratorAccountReturnPath(value, true), null, value);
  }
  assert.equal(configuratorAccountReturnPath('/', false), null);
});

test('the avatar uses the first letter of the first name, including Cyrillic', () => {
  assert.equal(accountInitial(' кирилл', 'Администратор', 'guest@example.test'), 'К');
  assert.equal(accountInitial('', 'Иванов', 'guest@example.test'), 'И');
  assert.equal(accountInitial('', '', 'guest@example.test'), 'G');
});
