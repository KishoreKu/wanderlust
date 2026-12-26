import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { TravelAnalytics } from './TravelAnalytics';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TravelAnalytics />
    </MemoryRouter>
  );
}

describe('TravelAnalytics consent controls', () => {
  it('shows partner widget consent on the combined app Travel route', () => {
    renderAt('/travel');
    expect(screen.getByText(/optional booking partner widgets/i)).toBeInTheDocument();
  });

  it('does not show Travel consent controls on the Gubbu assistant route', () => {
    const { container } = renderAt('/');
    expect(container).toBeEmptyDOMElement();
  });
});
