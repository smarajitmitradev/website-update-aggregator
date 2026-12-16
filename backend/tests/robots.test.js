const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRobotsRules, ruleMatches } = require('../src/utils/fetchWebsite');

test('robots parser applies the most specific matching group and allows longer exceptions', () => {
  const policy = parseRobotsRules([
    'User-agent: *',
    'Disallow: /private',
    '',
    'User-agent: WebsiteUpdateAggregator',
    'Disallow: /members',
    'Allow: /members/public',
    'Crawl-delay: 2',
  ].join('\n'), 'websiteupdateaggregator');

  assert.deepEqual(policy.disallow, ['/members']);
  assert.deepEqual(policy.allow, ['/members/public']);
  assert.equal(policy.crawlDelay, 2);
  assert.equal(ruleMatches('/members/secret', '/members'), true);
  assert.equal(ruleMatches('/members/public/story', '/members/public'), true);
  assert.equal(ruleMatches('/members/secret', '/members/public'), false);
});
