import test from 'node:test';
import assert from 'node:assert/strict';
import { threadFromUrl, serverOrigin, storageKey } from './thread.mjs';
const id = '12345678-1234-1234-1234-123456789abc';
test('pairing is scoped to an existing ChatGPT conversation', () => {
  assert.equal(threadFromUrl('https://chatgpt.com/c/' + id), id);
  assert.equal(threadFromUrl('https://chatgpt.com/g/example/c/' + id + '?x=1'), id);
  assert.equal(threadFromUrl('https://chatgpt.com/'), null);
  assert.equal(threadFromUrl('https://other.example/c/' + id), null);
  assert.equal(threadFromUrl('https://chatgpt.com/c/not-an-id'), null);
  assert.notEqual(storageKey(id), storageKey('other-thread'));
});
test('endpoint is a user-selected HTTPS origin or loopback development server', () => {
  assert.equal(serverOrigin('https://progress.example'), 'https://progress.example');
  assert.equal(serverOrigin('http://127.0.0.1:8789'), 'http://127.0.0.1:8789');
  for (const url of ['http://remote.example','https://user:pass@progress.example','https://progress.example/path','https://progress.example?token=x','file:///etc/passwd']) assert.equal(serverOrigin(url), null);
});
