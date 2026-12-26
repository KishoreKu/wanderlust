import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import TravelEssentials from '../pages/TravelEssentials';
import { getBlogPost } from './blogLoader';

const guides = [
  'solo-travel-safety-guide',
  'budget-travel-tips-2024',
  'best-time-visit-europe',
  'dubai-desert-safari-guide',
  'rome-colosseum-tours-guide',
  'southeast-asia-hidden-gems',
  'best-dog-food-busy-traveling-pet-parents-2026',
  'las-vegas-activities-guide',
];

test('each guide discloses and attributes two distinct picks from the packing checklist', () => {
  const { container, unmount } = render(<TravelEssentials />);
  const catalog = new Map([...container.querySelectorAll('article')].map(article => [
    new URL(article.querySelector('a').href).searchParams.get('asin'),
    article.querySelector('h3').textContent,
  ]));
  unmount();

  for (const slug of guides) {
    const page = new DOMParser().parseFromString(getBlogPost(slug).content, 'text/html');
    const section = page.querySelector('aside.packing-picks');
    expect(section, slug).toBeTruthy();
    expect(section.closest('ul')).toBeNull();
    expect(section.querySelector('p').textContent).toContain('As an Amazon Associate');
    expect(section.querySelector('a[href="/travel-essentials"]')).toBeTruthy();
    const links = [...section.querySelectorAll('a[target="_blank"]')];
    expect(links).toHaveLength(2);
    const ids = links.map(link => {
      const url = new URL(link.href);
      expect(url.origin + url.pathname).toBe('https://gubbu-api.westleylabs.com/go/amazon');
      expect(url.searchParams.get('market')).toBe('US');
      expect(url.searchParams.get('source')).toBe(slug);
      expect(link.relList.contains('sponsored')).toBe(true);
      const id = url.searchParams.get('asin');
      expect(catalog.has(id)).toBe(true);
      expect(link.textContent).toBe(catalog.get(id) + ' on Amazon');
      return id;
    });
    expect(new Set(ids).size).toBe(2);
  }
});
