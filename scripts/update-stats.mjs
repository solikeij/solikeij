import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'solikeij-readme-updater',
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function fetchText(url, customHeaders = {}) {
  const response = await fetch(url, { headers: { ...headers, ...customHeaders } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.text();
}

async function fetchJson(url) {
  return JSON.parse(await fetchText(url));
}

function parseCount(value) {
  const clean = String(value).replaceAll(',', '').trim().toUpperCase();
  if (clean.endsWith('K')) return Math.round(Number(clean.slice(0, -1)) * 1000);
  if (clean.endsWith('M')) return Math.round(Number(clean.slice(0, -1)) * 1000000);
  return Number(clean);
}

function formatCount(value) {
  if (value < 1000) return String(value);
  return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`;
}

async function metric(name, current, getValue) {
  try {
    const value = await getValue();
    if (!Number.isFinite(value) || value < 0) throw new Error(`invalid value: ${value}`);
    return value;
  } catch (error) {
    console.warn(`Could not fetch ${name}; keeping current value ${current}: ${error.message}`);
    return current;
  }
}

function readCurrent(svg, expression, label) {
  const match = svg.match(expression);
  if (!match) throw new Error(`Could not find existing ${label} value in SVG`);
  return parseCount(match[1]);
}

function bestStreakFromHtml(html) {
  const cells = [...html.matchAll(/<td\b[^>]*>/gi)].map(([tag]) => {
    const date = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/i)?.[1];
    const level = tag.match(/\bdata-level="(\d+)"/i)?.[1];
    return date && level !== undefined ? { date, level: Number(level) } : null;
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));

  let current = 0;
  let best = 0;
  let previous = null;
  for (const cell of cells) {
    const day = Date.parse(`${cell.date}T00:00:00Z`);
    if (cell.level > 0) {
      current = previous !== null && day - previous === 86400000 ? current + 1 : 1;
      best = Math.max(best, current);
    } else {
      current = 0;
    }
    previous = day;
  }
  return best;
}

function countFinishedProjects(source) {
  const start = source.search(/\bprojects\s*:\s*\[/);
  if (start < 0) throw new Error('Could not find projects array');
  const open = source.indexOf('[', start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let end = -1;
  for (let i = open; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = null;
    } else if (char === "'" || char === '"' || char === '`') {
      quote = char;
    } else if (char === '[') depth++;
    else if (char === ']' && --depth === 0) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('Could not parse projects array');
  return [...source.slice(open, end + 1).matchAll(/\bstatus\s*:\s*'Finished'/g)].length;
}

async function replaceFile(relativePath, transform, changed) {
  const filePath = path.join(root, relativePath);
  const before = await readFile(filePath, 'utf8');
  const after = transform(before);
  if (after !== before) {
    await writeFile(filePath, after, 'utf8');
    changed.push(relativePath);
  }
}

const statsPath = path.join(root, 'assets/stats-bar.svg');
const aboutPath = path.join(root, 'assets/about-card.svg');
const pennyPath = path.join(root, 'assets/card-pennyledger.svg');
const [statsSvg, aboutSvg, pennySvg] = await Promise.all([
  readFile(statsPath, 'utf8'), readFile(aboutPath, 'utf8'), readFile(pennyPath, 'utf8'),
]);
const current = {
  contributions: readCurrent(statsSvg, /<title>Stats — ([\d,.]+[KM]?) Contributions,/i, 'contributions'),
  repositories: readCurrent(statsSvg, /<title>Stats — [\d,.]+[KM]? Contributions, ([\d,.]+[KM]?) Repositories,/i, 'repositories'),
  apps: readCurrent(statsSvg, /<title>Stats — [\d,.]+[KM]? Contributions, [\d,.]+[KM]? Repositories, ([\d,.]+[KM]?) Shipped Apps,/i, 'shipped apps'),
  streak: readCurrent(statsSvg, /<title>Stats — [\d,.]+[KM]? Contributions, [\d,.]+[KM]? Repositories, [\d,.]+[KM]? Shipped Apps, (\d+)D Best Streak/i, 'best streak'),
  stars: readCurrent(pennySvg, /<text x="118" y="104"[^>]*>★\s*([\d,]+)\s*·\s*Finished<\/text>/i, 'PennyLedger stars'),
};
const aboutMeta = aboutSvg.match(/(<text x="28" y="146"[^>]*>[\s\S]*?\b)([\d,]+)( repositories\s*·\s*)([\d,]+)( shipped apps[\s\S]*?<\/text>)/i);
if (!aboutMeta) throw new Error('Could not find current repository and shipped app values in about-card.svg');
current.repositories = parseCount(aboutMeta[2]);
current.apps = parseCount(aboutMeta[4]);

const contribHtmlPromise = fetchText('https://github.com/users/solikeij/contributions', { Accept: 'text/html' });

const [contributions, repositories, stars, apps, streak] = await Promise.all([
  metric('contributions', current.contributions, async () => {
    const html = await contribHtmlPromise;
    const total = html.match(/(\d[\d,]*)\s+contributions\s+in\s+the\s+last\s+year/i);
    if (!total) throw new Error('could not parse yearly contribution total');
    return parseCount(total[1]);
  }),
  metric('repositories', current.repositories, async () => (await fetchJson('https://api.github.com/users/solikeij')).public_repos),
  metric('PennyLedger stars', current.stars, async () => (await fetchJson('https://api.github.com/repos/solikeij/PennyLedger')).stargazers_count),
  metric('shipped apps', current.apps, async () => countFinishedProjects(await fetchText('https://my-project-portfolio-keij.vercel.app/js/data/content.js', { Accept: 'text/plain' }))),
  metric('best streak', current.streak, async () => bestStreakFromHtml(await contribHtmlPromise)),
]);

const contribFmt = formatCount(contributions);
const reposFmt = formatCount(repositories);
const appsFmt = formatCount(apps);
const summary = `${contribFmt} Contributions, ${reposFmt} Repositories, ${appsFmt} Shipped Apps, ${streak}D Best Streak`;
const changed = [];

await replaceFile('assets/stats-bar.svg', (source) => source
  .replace(/<title>Stats — [^<]*<\/title>/, `<title>Stats — ${summary}</title>`)
  .replace(/(<text x="105" y="48"[^>]*>)[^<]*(<\/text>)/, `$1${contribFmt}$2`)
  .replace(/(<text x="315" y="48"[^>]*>)[^<]*(<\/text>)/, `$1${reposFmt}$2`)
  .replace(/(<text x="525" y="48"[^>]*>)[^<]*(<\/text>)/, `$1${appsFmt}$2`)
  .replace(/(<text x="735" y="48"[^>]*>)[^<]*(<\/text>)/, `$1${streak}D$2`), changed);
await replaceFile('assets/about-card.svg', (source) => source.replace(
  /(<text x="28" y="146"[^>]*>[\s\S]*?\b)[\d,]+( repositories\s*·\s*)[\d,]+( shipped apps[\s\S]*?<\/text>)/i,
  `$1${repositories}$2${apps}$3`,
), changed);
await replaceFile('assets/card-pennyledger.svg', (source) => source.replace(
  /(<text x="118" y="104"[^>]*>★\s*)[\d,]+(\s*·\s*Finished<\/text>)/i,
  `$1${stars}$2`,
), changed);
await replaceFile('README.md', (source) => source.replace(
  /(<img src="\.\/assets\/stats-bar\.svg" alt=")[^"]*(" width="840" \/>)/,
  `$1${summary}$2`,
), changed);

console.log('Profile telemetry:');
console.log(`  Contributions: ${contributions} (${contribFmt})`);
console.log(`  Repositories: ${repositories} (${reposFmt})`);
console.log(`  Shipped apps: ${apps} (${appsFmt})`);
console.log(`  PennyLedger stars: ${stars}`);
console.log(`  Best streak: ${streak} days`);
console.log(changed.length ? `Changed files: ${changed.join(', ')}` : 'Changed files: none');
