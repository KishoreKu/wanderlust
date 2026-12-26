import { useRef } from 'react';
import { usePartnerScript } from '../utils/partnerScripts';

export function KiwiWidget() {
    const containerRef = useRef(null);

    usePartnerScript(containerRef, 'https://tpscr.com/content?currency=usd&trs=483263&shmarker=692183&locale=en&powered_by=true&limit=4&primary_color=00AE98&results_background_color=FFFFFF&form_background_color=FFFFFF&campaign_id=111&promo_id=3411');

    return <div ref={containerRef} className="min-h-[400px]"></div>;
}
