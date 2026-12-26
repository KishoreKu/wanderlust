import { groups } from '../../src/data/travelProducts.js';

export const products = new Map(groups.flatMap(group => group.items.map(item => [item.asin, item.product])));

// Only aggregate route, date, response, source slug and product ID in Azure.
// Never return raw URLs, free-text searches, IPs or user agents.
export const query = String.raw`
ContainerAppConsoleLogs_CL
| where ContainerAppName_s == "gubbu-api" and Log_s contains "GET /go/amazon"
| parse Log_s with * 'GET /go/amazon' Tail ' HTTP/' * '" ' Status:int ' ' *
| where isnotnull(Status) and (Tail startswith "?" or Tail == "")
| extend Day=format_datetime(TimeGenerated, "yyyy-MM-dd"),
         Tag=extract(@"[?&](?:source|src)=([a-zA-Z0-9_-]{1,100})(?:&|$)", 1, Tail),
         Product=toupper(extract(@"[?&]asin=([a-zA-Z0-9]{10})(?:&|$)", 1, Tail))
| summarize Hits=count() by Day, Tag, Product, Status
`;

export function summarize(rows, start, end, filter = '') {
  const dates = new Map();
  for (let time = Date.parse(start); time <= Date.parse(end); time += 86400000) {
    dates.set(new Date(time).toISOString().slice(0, 10), { success: 0, failed: 0 });
  }
  const sources = new Map();
  const items = new Map();
  const errors = new Map();
  let checks = 0;
  const add = (map, key, type, count) => {
    if (!map.has(key)) map.set(key, { success: 0, failed: 0 });
    map.get(key)[type] += count;
  };
  for (const { Day, Tag, Product, Status, Hits } of rows) {
    if (!dates.has(Day)) continue;
    const hits = Number(Hits);
    if (Tag === 'deployment-check') {
      checks += hits;
      continue;
    }
    const source = Tag || 'unknown';
    if (filter && source !== filter) continue;
    const type = Number(Status) === 302 ? 'success' : 'failed';
    add(dates, Day, type, hits);
    add(sources, source, type, hits);
    add(items, Product || '', type, hits);
    if (type === 'failed') errors.set(Status, (errors.get(Status) || 0) + hits);
  }
  const ranked = map => [...map].sort(([, a], [, b]) => b.success - a.success || b.failed - a.failed);
  const total = key => [...dates.values()].reduce((sum, row) => sum + row[key], 0);
  return { dates, sources: ranked(sources), items: ranked(items), errors, checks,
    success: total('success'), failed: total('failed') };
}
