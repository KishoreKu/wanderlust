import { expect, test } from 'vitest';
import { isAssistant, tripQuestion, takeTripQuestion } from './services';

test('legacy destinations load travel and app aliases open the assistant', () => {
  for (const path of ['/', '/app', '/app/', '/index.html']) expect(isAssistant(path)).toBe(true);
  for (const path of ['/travel', '/blog/rome', '/hotels', '/flights']) expect(isAssistant(path)).toBe(false);
});

test('a trip question survives a full navigation and is consumed only once', () => {
  const query = 'Kyoto & 大阪 #2 + 30%';
  const url = new URL(tripQuestion(query));
  expect(url.search).toBe('?mode=Travel');
  window.history.replaceState(null, '', url);
  expect(takeTripQuestion()).toBe(query);
  expect(window.location.hash).toBe('');
  expect(takeTripQuestion()).toBe('');
});
