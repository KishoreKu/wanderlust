import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { query, summarize, products } from './report.mjs';

const subscription = '0a9d34ca-e82d-4743-8a07-845c869b1171';
const workspace = '1d768b09-caaf-45f3-a84c-b13dca0d374e';
const metadata = JSON.parse(readFileSync(new URL('../../public/blog-metadata.json', import.meta.url)));
const css = readFileSync(new URL('style.css', import.meta.url), 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const sources = new Map(Object.entries(metadata).map(([slug, post]) => [slug, post.title]));
sources.set('blog', 'Blog · article unspecified');
sources.set('travel-essentials', 'Travel essentials');
sources.set('unknown', 'No source recorded');

let cached;
let pending;
async function load() {
  if (cached && Date.now() - cached.timestamp < 60000) return cached;
  if (!pending) {
    pending = promisify(execFile)('az', ['monitor', 'log-analytics', 'query',
      '--subscription', subscription, '-w', workspace, '--analytics-query', query,
      '-t', 'P30D', '-o', 'json', '--only-show-errors'], { timeout: 30000, maxBuffer: 8 * 1024 * 1024 })
      .then(({ stdout }) => {
        const rows = JSON.parse(stdout);
        if (!Array.isArray(rows) || rows.some(row => !row.Day || !Number(row.Hits) || !Number(row.Status))) {
          throw new Error('Unexpected Azure query result');
        }
        cached = { timestamp: Date.now(), rows };
        return cached;
      }).finally(() => { pending = undefined; });
  }
  return pending;
}

function table(title, rows, label) {
  return `<section><h2>${title}</h2><table><thead><tr><th>Ranked by redirects</th><th>Sent</th><th>Failed</th></tr></thead>
    <tbody>${rows.map(([key, counts]) => `<tr><td>${label(key)}</td><td>${counts.success}</td><td>${counts.failed}</td></tr>`).join('') ||
      '<tr><td colspan="3">No requests in this period.</td></tr>'}</tbody></table></section>`;
}

function dashboard({ rows, timestamp }, params) {
  const days = [7, 14, 30].includes(+params.get('days')) ? +params.get('days') : 30;
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const start = iso(timestamp - (days - 1) * 86400000);
  const end = iso(timestamp);
  const all = summarize(rows, start, end);
  const filter = all.sources.find(([slug]) => slug === params.get('source'))?.[0] || '';
  const report = filter ? summarize(rows, start, end, filter) : all;
  const { success, failed, dates, checks, errors } = report;
  const max = Math.max(1, ...[...dates.values()].map(d => d.success + d.failed));
  const name = slug => escape(sources.get(slug) || slug);
  const stamp = new Date(timestamp).toISOString().slice(0,16).replace('T',' ');
  return `<header><strong>Gubbu / Amazon US</strong><span>Azure logs · ${stamp} UTC</span></header>
    <div class="top"><h1>Affiliate traffic</h1>
    <form><label>Period<select name="days">${[7,14,30].map(n => `<option value="${n}" ${days===n?'selected':''}>Last ${n} days</option>`).join('')}</select></label>
    <label>Source<select name="source"><option value="">All sources</option>${all.sources.map(([slug]) =>
      `<option value="${escape(slug)}" ${slug===filter?'selected':''}>${name(slug)}</option>`).join('')}</select></label>
    <button>Update</button></form></div>
    <div class="metrics"><div>Requests<b>${success + failed}</b></div><div>Sent to Amazon<b class="green">${success}</b></div><div>Failed<b class="red">${failed}</b></div></div>
    <section><h2>Daily requests</h2><p><span class="green">● Redirects</span> &nbsp; <span class="red">● Failures</span> · Peak ${success+failed?max:0} per day</p>
    <div class="chart">${[...dates].map(([day,d]) => {
      const label = `${day} · ${d.success} sent · ${d.failed} failed`;
      return `<div tabindex="0" role="img" aria-label="${label}" data-label="${label}"><i style="height:${100*d.failed/max}%"></i><i style="height:${100*d.success/max}%"></i></div>`;
    }).join('')}</div><div class="axis"><span>${start}</span><span>${end} UTC</span></div>
    ${failed ? `<p class="red">${[...errors].map(([status,n])=>`${n} × HTTP ${Number(status)}`).join(' · ')}</p>` : ''}
    <p>${checks} deployment checks excluded across all sources. Counts include repeat requests and may include bots.</p></section>
    <div class="tables">
    ${table('Sources',report.sources,key=>`<a href="?days=${days}&amp;source=${encodeURIComponent(key)}">${name(key)}</a>`)}
    ${table('Products',report.items,key=>key ? `${escape(products.get(key) || 'Other product')}<small>${escape(key)}</small>` : 'Search or unspecified product')}
    </div>
    <footer>Sent counts HTTP 302 responses from Gubbu. Check <a href="https://affiliate-program.amazon.com/home" rel="noreferrer">Amazon Associates</a> for attributed clicks, orders and earnings. Data refreshes on request after one minute.</footer>`;
}

const host = '127.0.0.1';
const port = 5198;
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  if (req.headers.host !== host + ':' + port || req.method !== 'GET' || req.url.split('?')[0] !== '/') {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const head = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gubbu • Affiliate traffic</title><style>${css}</style><main>`;
  try {
    res.end(head + dashboard(await load(), new URLSearchParams(req.url.split('?')[1])) + '</main></html>');
  } catch {
    res.writeHead(503).end(head + '<h1>Report unavailable</h1><p>Check Azure CLI sign-in and access to Gubbu’s Log Analytics workspace, then reload.</p></main></html>');
  }
}).listen(port, host, () => console.log(`Gubbu analytics at http://${host}:${port}/`));
