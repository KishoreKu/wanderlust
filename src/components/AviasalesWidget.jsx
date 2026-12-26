import { useRef } from 'react';
import { usePartnerScript } from '../utils/partnerScripts';

export function AviasalesWidget() {
    const containerRef = useRef(null);

    usePartnerScript(containerRef, 'https://tpscr.com/content?currency=usd&trs=483263&shmarker=692183&show_hotels=true&powered_by=true&locale=en&searchUrl=www.aviasales.com%2Fsearch&primary_override=%2332a8dd&color_button=%2332a8dd&color_icons=%2332a8dd&dark=%23262626&light=%23FFFFFF&secondary=%23FFFFFF&special=%23C4C4C4&color_focused=%2332a8dd&border_radius=0&plain=false&promo_id=7879&campaign_id=100');

    return <div ref={containerRef} className="min-h-[400px]"></div>;
}
