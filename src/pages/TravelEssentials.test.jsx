import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import TravelEssentials from './TravelEssentials';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test('packing selections survive filters and remounts', () => {
  const { unmount } = render(<TravelEssentials />);
  fireEvent.click(screen.getByLabelText('Packing cubes'));
  fireEvent.click(screen.getByRole('button', { name: 'Family' }));
  expect(screen.queryByLabelText('Packing cubes')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('1 packed');
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  unmount();
  render(<TravelEssentials />);
  expect(screen.getByLabelText('Packing cubes')).toBeChecked();
  fireEvent.click(screen.getByLabelText('Packing cubes'));
  expect(screen.getByRole('status')).toHaveTextContent('0 packed');
});

test('each link opens a distinct US product via the affiliate API', () => {
  render(<TravelEssentials />);
  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(20);
  const asins = links.map(link => {
    const url = new URL(link.href);
    expect(url.origin + url.pathname).toBe('https://gubbu-api.westleylabs.com/go/amazon');
    expect(url.searchParams.get('market')).toBe('US');
    expect(url.searchParams.get('source')).toBe('travel-essentials');
    expect(link.rel).toContain('sponsored');
    expect(url.searchParams.has('query')).toBe(false);
    const asin = url.searchParams.get('asin');
    expect(asin).toMatch(/^[A-Z0-9]{10}$/);
    return asin;
  });
  expect(new Set(asins).size).toBe(20);
});
