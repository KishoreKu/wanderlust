import { expect, test } from 'vitest';
import { products, summarize } from './report.mjs';

const request = (Tag, Status, Hits, Product = '', Day = '2026-12-20') =>
  ({ Day, Tag, Status, Hits, Product });
const rows = [
  request('solo', '302', '3', 'B0C9CJKCH3'),
  request('blog', '404', '24'),
  request('deployment-check', '302', '5'),
  request('deployment-check', '404', '1'),
  request('solo', '503', '1', 'B0C9CJKCH3'),
  request('vegas', '302', '4', 'B07KC5DWCC'),
  request('vegas', '302', '1', 'B0C9CJKCH3'),
  request('earlier', '302', '7', '', '2026-12-18'),
];

test('separates failures, removes deployment checks and ranks product redirects across articles', () => {
  const report = summarize(rows, '2026-12-19', '2026-12-21');
  expect(report).toMatchObject({ success: 8, failed: 25, checks: 6 });
  expect(report.sources[0][0]).toBe('vegas');
  expect(report.items[0]).toEqual(['B0C9CJKCH3', { success: 4, failed: 1 }]);
  expect(products.get(report.items[0][0])).toContain('Anker');
  expect(report.errors.get('404')).toBe(24);
  expect(report.dates.size).toBe(3);
  expect(report.dates.get('2026-12-19')).toEqual({ success: 0, failed: 0 });
});

test('limits the product breakdown and totals to the selected guide', () => {
  const report = summarize(rows, '2026-12-19', '2026-12-21', 'solo');
  expect(report).toMatchObject({ success: 3, failed: 1 });
  expect(report.items).toEqual([['B0C9CJKCH3', { success: 3, failed: 1 }]]);
});

test('keeps missing source and product identifiers separate from known products', () => {
  const report = summarize([request('', '302', '2')], '2026-12-20', '2026-12-20');
  expect(report.sources[0][0]).toBe('unknown');
  expect(report.items[0][0]).toBe('');
});
