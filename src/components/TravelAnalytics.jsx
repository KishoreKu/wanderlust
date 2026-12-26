import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PARTNER_CONSENT_KEY, revokePartnerScripts } from '../utils/partnerScripts';
import { isAssistant, travelBuild } from '../services';

const connectionString = import.meta.env.VITE_APP_INSIGHTS_CONNECTION_STRING;
let insights;
async function initialize() {
  const { ApplicationInsights } = await import('@microsoft/applicationinsights-web');
  const client = new ApplicationInsights({ config: {
    connectionString, disableCookiesUsage: true, disableAjaxTracking: true,
    disableFetchTracking: true, disableExceptionTracking: true, enableAutoRouteTracking: false,
  } });
  client.loadAppInsights();
  client.addTelemetryInitializer(item => {
    if (item.baseType !== 'EventData') return false;
    if (item.ext) delete item.ext.web;
    return true;
  });
  return client;
}

export function TravelAnalytics() {
  const { pathname } = useLocation();
  const showPartnerConsent = travelBuild || !isAssistant(pathname);
  const analyticsEnabled = travelBuild && Boolean(connectionString);
  const [consent, setConsent] = useState(() => localStorage.getItem('travel-metrics'));
  const [partnerConsent, setPartnerConsent] = useState(() => localStorage.getItem(PARTNER_CONSENT_KEY));
  useEffect(() => {
    if (!analyticsEnabled || consent !== 'yes') return;
    let active = true;
    insights ??= initialize();
    insights.then(client => {
      const section = ['blog', 'destinations', 'flights', 'hotels', 'deals'].includes(pathname.split('/')[1])
        ? pathname.split('/')[1] : 'other';
      if (active) client.trackEvent({ name: 'TravelVisit' }, { section });
    }).catch(() => { insights = undefined; });
    return () => { active = false; };
  }, [pathname, consent, analyticsEnabled]);
  function choose(value) {
    localStorage.setItem('travel-metrics', value);
    setConsent(value);
  }
  function choosePartners(value) {
    const wasAllowed = localStorage.getItem(PARTNER_CONSENT_KEY) === 'yes';
    localStorage.setItem(PARTNER_CONSENT_KEY, value);
    setPartnerConsent(value);
    window.dispatchEvent(new CustomEvent('travel-partner-choice', { detail: value }));
    if (value === 'yes') window.dispatchEvent(new Event('travel-partner-consent'));
    else if (wasAllowed) {
      revokePartnerScripts();
      window.location.reload();
    }
  }
  if (!showPartnerConsent && !analyticsEnabled) return null;
  return <aside className="bg-slate-900 p-3 text-center text-sm text-white space-y-2">
    {showPartnerConsent && <div>{partnerConsent ? <button className="underline" onClick={() => choosePartners(partnerConsent === 'yes' ? 'no' : 'yes')}>
      {partnerConsent === 'yes' ? 'Turn off optional partner widgets' : 'Allow optional partner widgets'}
    </button> : <>Allow optional booking partner widgets to load third-party content?
      <button className="mx-3 underline" onClick={() => choosePartners('yes')}>Allow</button>
      <button className="underline" onClick={() => choosePartners('no')}>Decline</button></>}</div>}
    {analyticsEnabled && <div>{consent ? <button className="underline" onClick={() => choose(consent === 'yes' ? 'no' : 'yes')}>
      {consent === 'yes' ? 'Turn off travel analytics' : 'Allow travel analytics'}
    </button> : <>Allow Westley Labs to count travel page visits with Microsoft Application Insights?
      <button className="mx-3 underline" onClick={() => choose('yes')}>Allow</button>
      <button className="underline" onClick={() => choose('no')}>Decline</button></>}</div>}
  </aside>;
}
