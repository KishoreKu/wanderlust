import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendPartnerScript, PARTNER_CONSENT_KEY, revokePartnerScripts } from './partnerScripts';

afterEach(() => {
  revokePartnerScripts();
  localStorage.clear();
  document.head.innerHTML = '';
  vi.restoreAllMocks();
});

describe('partner widget consent', () => {
  it('does not insert a script before consent and inserts it after opt in', () => {
    const cleanup = appendPartnerScript(document.head, 'https://partner.example/widget.js');
    expect(document.querySelector('script')).toBeNull();
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    window.dispatchEvent(new Event('travel-partner-consent'));
    expect(document.querySelector('script')?.src).toBe('https://partner.example/widget.js');
    cleanup();
  });

  it('loads immediately for a saved opt in', () => {
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    appendPartnerScript(document.head, 'https://partner.example/widget.js');
    expect(document.querySelector('script')?.src).toBe('https://partner.example/widget.js');
  });

  it('removes active partner scripts when consent is revoked', () => {
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    appendPartnerScript(document.head, 'https://partner.example/widget.js');
    revokePartnerScripts();
    expect(document.querySelector('script')).toBeNull();
  });

  it('initializes GetYourGuide only after its script loads', () => {
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    const initialize = vi.fn();
    appendPartnerScript(document.head, 'https://widget.getyourguide.com/widget.js', {}, initialize);
    expect(initialize).not.toHaveBeenCalled();
    document.querySelector('script').dispatchEvent(new Event('load'));
    expect(initialize).toHaveBeenCalledOnce();
  });

  it('shares one in-flight script and notifies each widget when it loads', () => {
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    const first = vi.fn();
    const second = vi.fn();
    appendPartnerScript(document.head, 'https://widget.getyourguide.com/widget.js', {}, first);
    appendPartnerScript(document.head, 'https://widget.getyourguide.com/widget.js', {}, second);
    expect(document.querySelectorAll('script')).toHaveLength(1);
    document.querySelector('script').dispatchEvent(new Event('load'));
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('does not load after a waiting widget is cleaned up', () => {
    const cleanup = appendPartnerScript(document.head, 'https://partner.example/widget.js');
    cleanup();
    localStorage.setItem(PARTNER_CONSENT_KEY, 'yes');
    window.dispatchEvent(new Event('travel-partner-consent'));
    expect(document.querySelector('script')).toBeNull();
  });
});
