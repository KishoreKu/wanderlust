import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { Assistant } from './Assistant';
beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); });
function open() { return render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Assistant /></MemoryRouter>); }
test('submits a Travel handoff once after mounting', async () => {
  const api = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer: 'Visit Kyoto in May.' }) });
  vi.stubGlobal('fetch', api);
  render(<StrictMode><MemoryRouter initialEntries={['/?mode=Travel']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Assistant initialQuery="Kyoto in May" />
  </MemoryRouter></StrictMode>);
  expect(await screen.findByText('Visit Kyoto in May.')).toBeInTheDocument();
  expect(api).toHaveBeenCalledTimes(1);
  expect(api.mock.calls[0][1].signal.aborted).toBe(false);
  expect(JSON.parse(api.mock.calls[0][1].body).mode).toBe('Travel');
});
test('submits to the general assistant and stores the answer', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer: 'Here is your draft.', capabilities: ['creation'] }) });
  vi.stubGlobal('fetch', fetchMock);
  open();
  fireEvent.change(screen.getByLabelText('Ask Gubbu'), { target: { value: 'Write a proposal' } });
  fireEvent.click(screen.getByLabelText('Send request'));
  expect(await screen.findByText('Here is your draft.')).toBeInTheDocument();
  expect(fetchMock.mock.calls[0][0]).toBe('/api-proxy/assistant');
  expect(JSON.parse(localStorage.getItem('gubbu-conversations'))[0].messages).toHaveLength(2);
});
test('restores failed requests for retry without duplicating messages', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Service unavailable')));
  open();
  fireEvent.change(screen.getByLabelText('Ask Gubbu'), { target: { value: 'Help me plan' } });
  fireEvent.click(screen.getByLabelText('Send request'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
  expect(screen.getByLabelText('Ask Gubbu')).toHaveValue('Help me plan');
  await waitFor(() => expect(JSON.parse(localStorage.getItem('gubbu-conversations'))[0].messages).toHaveLength(0));
});
test('connections disclose missing integrations', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: /Connections/ }));
  expect(screen.getAllByText('Not connected')).toHaveLength(3);
});
test('renders Travel mode, RAG sources, and confirm-first action cards', async () => {
  const openSpy = vi.fn();
  vi.stubGlobal('open', openSpy);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({
      answer: 'You can search hotels in Tokyo.',
      capabilities: ['travel'],
      grounded: true,
      rag: { top: [{ title: 'Tokyo Guide', url: '/blog/tokyo', similarity: 0.91 }] },
      actions: [{
        id: 'act-1',
        type: 'open_hotel_search',
        label: 'Tokyo Hotels',
        url: 'https://gubbu-api.westleylabs.com/go/hotels?city=Tokyo&country=Japan&adults=2',
        description: 'Opens Gubbu hotel partner search.',
        requires_confirmation: true,
        external: true,
      }],
    }),
  }));
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Travel' }));
  fireEvent.change(screen.getByLabelText('Ask Gubbu'), { target: { value: 'Hotels in Tokyo' } });
  fireEvent.click(screen.getByLabelText('Send request'));
  expect(await screen.findByText('Tokyo Guide')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Review & run' }));
  expect(openSpy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm open' }));
  expect(openSpy).toHaveBeenCalledWith(
    'https://gubbu-api.westleylabs.com/go/hotels?city=Tokyo&country=Japan&adults=2',
    '_blank',
    'noopener,noreferrer'
  );
});
test('supports SSE streaming responses from /assistant', async () => {
  const encoder = new TextEncoder();
  const payload = [
    'data: {"type":"meta","capabilities":["travel"],"grounded":false,"rag":{"top":[]}}\n\n',
    'data: {"type":"delta","text":"Hello "}\n\n',
    'data: {"type":"delta","text":"traveler!"}\n\n',
    'data: {"type":"done","answer":"Hello traveler!","capabilities":["travel"],"grounded":false,"rag":{"top":[]},"actions":[]}\n\n',
  ].join('');
  let sent = false;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/event-stream' : null) },
    body: {
      getReader: () => ({
        read: async () => {
          if (sent) return { done: true, value: undefined };
          sent = true;
          return { done: false, value: encoder.encode(payload) };
        },
      }),
    },
  }));
  open();
  fireEvent.change(screen.getByLabelText('Ask Gubbu'), { target: { value: 'Say hi' } });
  fireEvent.click(screen.getByLabelText('Send request'));
  expect(await screen.findByText('Hello traveler!')).toBeInTheDocument();
});
test('double Escape triggers emergency stop notice', async () => {
  open();
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(await screen.findByText('Stopped (Esc Esc)')).toBeInTheDocument();
});
