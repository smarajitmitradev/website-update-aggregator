const test = require('node:test');
const assert = require('node:assert/strict');
const { encryptSecret, decryptSecret } = require('../src/utils/secrets');
const { parseApiResponse } = require('../src/utils/fetchWebsite');

test('API credentials are encrypted and can be decrypted with the configured secret', () => {
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-to-use-for-tests';
  const token = 'private-api-token';
  const encrypted = encryptSecret(token);
  assert.notEqual(encrypted, token);
  assert.equal(decryptSecret(encrypted), token);
  assert.throws(() => decryptSecret(`${encrypted.slice(0, -2)}00`));
});

test('JSON API parsing only accepts HTTP(S) article links', () => {
  const body = JSON.stringify({ articles: [
    { title: 'Good article', url: '/stories/one', published_at: '2026-01-02T03:04:05Z' },
    { title: 'Unsafe article', url: 'javascript:alert(1)' },
  ] });
  const articles = parseApiResponse(body, 'https://publisher.example/api/articles', 'Technology');
  assert.equal(articles.length, 1);
  assert.equal(articles[0].originalUrl, 'https://publisher.example/stories/one');
  assert.equal(articles[0].category, 'Technology');
});
