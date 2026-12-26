import { useRef } from 'react';
import { usePartnerScript } from '../utils/partnerScripts';

export function AirHelpWidget() {
    const containerRef = useRef(null);

    usePartnerScript(containerRef, 'https://tpscr.com/content?trs=483263&shmarker=692183&lang=en&powered_by=true&campaign_id=120&promo_id=8679');

    return <div ref={containerRef} className="min-h-[300px]"></div>;
}
