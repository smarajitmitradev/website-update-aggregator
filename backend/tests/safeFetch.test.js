const test = require('node:test');
const assert = require('node:assert/strict');
const { isPublicAddress, resolvePublicHost } = require('../src/utils/safeFetch');

test('public destination validation rejects private and special IPv4 ranges', () => {
  for (const address of ['127.0.0.1', '10.0.0.4', '172.20.1.1', '192.168.1.1', '169.254.169.254', '192.0.2.10', '192.88.99.1', '198.51.100.5', '203.0.113.5']) {
    assert.equal(isPublicAddress(address), false, `${address} must be blocked`);
  }
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('192.0.66.108'), true);
});

test('public destination validation rejects local and non-global IPv6 ranges', () => {
  for (const address of ['::1', 'fc00::1', 'fe80::1', '2001:db8::1', '::ffff:127.0.0.1']) {
    assert.equal(isPublicAddress(address), false, `${address} must be blocked`);
  }
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
  assert.equal(isPublicAddress('2001:4860:4860::8888'), true);
});

test('host validation refuses local-only hostnames', async () => {
  await assert.rejects(resolvePublicHost('localhost'), /Internal network destinations/);
  await assert.rejects(resolvePublicHost('metadata.internal'), /Internal network destinations/);
});
