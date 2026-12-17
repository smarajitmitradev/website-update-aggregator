const Parser = require('rss-parser');
const cheerio = require('cheerio');
const Website = require('../models/Website');
const Update = require('../models/Update');
const Settings = require('../models/Settings');
const { safeFetch } = require('./safeFetch');
const { decryptSecret } = require('./secrets');

const parser = new Parser({ timeout: 12000, maxContentLength: 3 * 1024 * 1024 });
const robotsCache = new Map();
const lastRequestByHost = new Map();

function parseRobotsRules(text, userAgent) {
  const groups = [];
  let current = null;
  let hasDirectives = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split('#')[0].trim();
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (key === 'user-agent' && value) {
      if (!current || hasDirectives) {
        current = { agents: [], allow: [], disallow: [], crawlDelay: 0 };
        groups.push(current);
        hasDirectives = false;
      }
      current.agents.push(value.toLowerCase());
    } else if (current && key === 'allow' && value) {
      current.allow.push(value);
      hasDirectives = true;
    } else if (current && key === 'disallow' && value) {
      current.disallow.push(value);
      hasDirectives = true;
    } else if (current && key === 'crawl-delay') {
      current.crawlDelay = Math.min(Number(value) || 0, 60);
      hasDirectives = true;
    }
  }
  const specific = groups.filter((group) => group.agents.some((agent) => agent !== '*' && userAgent.includes(agent)));
  const specificLength = specific.length
    ? Math.max(...specific.flatMap((group) => group.agents.filter((agent) => agent !== '*' && userAgent.includes(agent)).map((agent) => agent.length)))
    : 0;
  const selected = specific.length
    ? specific.filter((group) => group.agents.some((agent) => agent !== '*' && userAgent.includes(agent) && agent.length === specificLength))
    : groups.filter((group) => group.agents.includes('*'));
  return {
    allow: selected.flatMap((group) => group.allow),
    disallow: selected.flatMap((group) => group.disallow),
    crawlDelay: selected.reduce((delay, group) => Math.max(delay, group.crawlDelay), 0),
  };
}

function ruleMatches(path, rule) {
  const endAnchored = rule.endsWith('$');
  const source = endAnchored ? rule.slice(0, -1) : rule;
  const expression = source.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  try { return new RegExp(`^${expression}${endAnchored ? '$' : ''}`).test(path); } catch { return false; }
}

function cleanText(value, maxLength) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function normalizeUrl(value) {
  const url = new URL(value);
  url.hash = '';
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach((key) => url.searchParams.delete(key));
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString();
}

function articleUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function imageUrl(value, baseUrl) {
  if (!value) return '';
  return articleUrl(value, baseUrl) || '';
}

async function checkRobots(urlString) {
  const url = new URL(urlString);
  const robotsUrl = `${url.origin}/robots.txt`;
  let rules = robotsCache.get(url.origin);
  if (!rules || Date.now() - rules.at > 60 * 60 * 1000) {
    try {
      const response = await safeFetch(robotsUrl);
      rules = { at: Date.now(), text: response.body };
    } catch (error) {
      if (error.upstreamStatus === 404) {
        rules = { at: Date.now(), text: '' };
      } else {
        throw new Error(`Could not verify robots.txt for ${url.hostname}: ${error.message}`);
      }
    }
    robotsCache.set(url.origin, rules);
  }
  const userAgent = (process.env.BOT_USER_AGENT || 'WebsiteUpdateAggregator').split('/')[0].toLowerCase();
  const policy = parseRobotsRules(rules.text, userAgent);
  const path = `${url.pathname}${url.search}`;
  const matchingRules = [
    ...policy.allow.filter((rule) => ruleMatches(path, rule)).map((rule) => ({ rule, allow: true })),
    ...policy.disallow.filter((rule) => ruleMatches(path, rule)).map((rule) => ({ rule, allow: false })),
  ].sort((a, b) => b.rule.length - a.rule.length);
  if (matchingRules[0] && !matchingRules[0].allow) {
    throw Object.assign(new Error(`Fetching disallowed by robots.txt: ${url.hostname}${path}`), { status: 403 });
  }
  const previous = lastRequestByHost.get(url.hostname) || 0;
  const wait = policy.crawlDelay * 1000 - (Date.now() - previous);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestByHost.set(url.hostname, Date.now());
}

async function fetchPermitted(url) {
  await checkRobots(url);
  return safeFetch(url);
}

function getImage(item, baseUrl) {
  if (item.enclosure?.url) return imageUrl(item.enclosure.url, baseUrl);
  const html = item['content:encoded'] || item.content || item.description || '';
  const image = html.match(/<img[^>]+src=["']([^"']+)/i);
  return image ? imageUrl(image[1], baseUrl) : '';
}

function mapRssItems(items, baseUrl, category) {
  return items.map((item) => {
    const link = item.link || item.guid;
    if (!link) return null;
    const originalUrl = articleUrl(link, baseUrl);
    if (!originalUrl) return null;
    const dateValue = item.isoDate || item.pubDate;
    const publishedAt = dateValue ? new Date(dateValue) : null;
    return {
      title: cleanText(item.title, 500) || originalUrl,
      description: cleanText(item.contentSnippet || item.summary || item.description, 5000),
      content: cleanText(item['content:encoded'] || item.content, 20000),
      image: getImage(item, baseUrl),
      originalUrl,
      normalizedUrl: normalizeUrl(originalUrl),
      publishedAt: publishedAt && !Number.isNaN(publishedAt.getTime()) ? publishedAt : null,
      category,
    };
  }).filter(Boolean);
}

async function parseFeed(feedUrl, category) {
  const response = await fetchPermitted(feedUrl);
  const parsed = await parser.parseString(response.body);
  return mapRssItems(parsed.items || [], feedUrl, category);
}

function parseApiResponse(body, apiUrl, category) {
  let payload;
  try { payload = JSON.parse(body); } catch { throw new Error('Configured API did not return valid JSON'); }
  const items = Array.isArray(payload) ? payload :
    payload?.items || payload?.articles || payload?.results || payload?.data?.items || payload?.data?.articles || payload?.data;
  if (!Array.isArray(items)) throw new Error('Configured API response must contain an article array');
  return items.map((item) => {
    const link = item.url || item.link || item.permalink || item.canonical_url;
    if (!link) return null;
    const originalUrl = articleUrl(link, apiUrl);
    if (!originalUrl) return null;
    const dateValue = item.publishedAt || item.published_at || item.pubDate || item.date;
    const parsedDate = dateValue ? new Date(dateValue) : null;
    return {
      title: cleanText(item.title || item.name, 500) || originalUrl,
      description: cleanText(item.description || item.summary || item.excerpt, 5000),
      content: cleanText(item.content || item.body, 20000),
      image: imageUrl(item.image || item.imageUrl || item.image_url, apiUrl),
      originalUrl,
      normalizedUrl: normalizeUrl(originalUrl),
      publishedAt: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null,
      category,
    };
  }).filter(Boolean);
}

async function discoverFeed(homepageUrl) {
  const response = await fetchPermitted(homepageUrl);
  const $ = cheerio.load(response.body);
  const link = $('link[rel="alternate"][type*="rss"], link[rel="alternate"][type*="atom"], link[rel="alternate"][type*="xml"]').first().attr('href');
  return link ? new URL(link, homepageUrl).toString() : '';
}

async function parseHtml(homepageUrl, category) {
  const response = await fetchPermitted(homepageUrl);
  const $ = cheerio.load(response.body);
  const links = new Map();
  $('article a[href], main a[href], [role="main"] a[href]').each((_, element) => {
    const link = $(element).attr('href');
    const title = cleanText($(element).text() || $(element).find('img').attr('alt'), 500);
    if (!link || title.length < 12) return;
    try {
      const originalUrl = new URL(link, homepageUrl);
      if (!['http:', 'https:'].includes(originalUrl.protocol) || originalUrl.hostname !== new URL(homepageUrl).hostname) return;
      const normalizedUrl = normalizeUrl(originalUrl.toString());
      const article = $(element).closest('article');
      links.set(normalizedUrl, {
        title,
        description: cleanText(article.find('p').first().text(), 1000),
        image: imageUrl(article.find('img').first().attr('src'), homepageUrl),
        originalUrl: originalUrl.toString(),
        normalizedUrl,
        publishedAt: null,
        category,
      });
    } catch { /* Invalid article links are ignored. */ }
  });
  return [...links.values()].slice(0, 30);
}

async function fetchWebsite(websiteId) {
  const now = new Date();
  const website = await Website.findOneAndUpdate({
    _id: websiteId,
    isActive: true,
    $or: [{ fetchLockUntil: null }, { fetchLockUntil: { $lte: now } }],
  }, {
    $set: { fetchStatus: 'fetching', fetchError: '', fetchLockUntil: new Date(now.getTime() + 10 * 60 * 1000) },
  }, { returnDocument: 'after' }).select('+apiTokenEncrypted +fetchLockUntil');
  if (!website) {
    const exists = await Website.exists({ _id: websiteId });
    if (!exists) throw Object.assign(new Error('Website not found'), { status: 404 });
    const active = await Website.exists({ _id: websiteId, isActive: true });
    if (!active) throw Object.assign(new Error('Website monitoring is disabled'), { status: 409 });
    throw Object.assign(new Error('A fetch is already in progress for this website'), { status: 409 });
  }

  try {
    let feedUrl = website.rssFeedUrl;
    let articles = [];
    if (!feedUrl) feedUrl = await discoverFeed(website.url);
    if (feedUrl) {
      website.rssFeedUrl = feedUrl;
      articles = await parseFeed(feedUrl, website.category);
    } else if (website.apiUrl) {
      await checkRobots(website.apiUrl);
      const token = decryptSecret(website.apiTokenEncrypted);
      const headers = token ? { authorization: `Bearer ${token}` } : {};
      const response = await safeFetch(website.apiUrl, headers);
      articles = parseApiResponse(response.body, website.apiUrl, website.category);
    } else {
      articles = await parseHtml(website.url, website.category);
    }
    const settings = await Settings.findOne();
    const limit = settings?.articlesPerWebsite || Number(process.env.DEFAULT_ARTICLES_PER_WEBSITE) || 20;
    let added = 0;
    for (const article of articles.slice(0, limit)) {
      if (!article.title || !article.originalUrl) continue;
      try {
        await Update.create({ ...article, websiteId: website._id });
        added += 1;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    const interval = settings?.fetchInterval || Number(process.env.DEFAULT_FETCH_INTERVAL_MINUTES) || 15;
    website.lastFetchedAt = new Date();
    website.nextFetchAt = new Date(Date.now() + interval * 60 * 1000);
    website.fetchStatus = 'success';
    website.fetchError = '';
    website.fetchFailures = 0;
    website.fetchLockUntil = null;
    await website.save();
    return { added, checked: articles.length };
  } catch (error) {
    website.fetchStatus = 'error';
    website.fetchError = String(error.message || 'Fetch failed').slice(0, 1000);
    website.fetchFailures = Math.min((website.fetchFailures || 0) + 1, 10);
    const retryMinutes = Math.min(15 * (2 ** (website.fetchFailures - 1)), 360);
    website.nextFetchAt = new Date(Date.now() + retryMinutes * 60 * 1000);
    website.fetchLockUntil = null;
    await website.save();
    throw error;
  }
}

module.exports = { fetchWebsite, normalizeUrl, checkRobots, parseRobotsRules, ruleMatches, parseApiResponse };
