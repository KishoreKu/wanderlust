import { useCallback, useEffect, useRef, useState } from 'react';
import { usePartnerScript } from '../utils/partnerScripts';

export function AviasalesPopularWidget() {
    const containerRef = useRef(null);
    const [consent, setConsent] = useState(() => localStorage.getItem('travel-partners'));
    const [isLoading, setIsLoading] = useState(() => localStorage.getItem('travel-partners') === 'yes');
    const loaded = useCallback(() => setIsLoading(false), []);
    const failed = useCallback(() => setIsLoading(false), []);

    usePartnerScript(containerRef, 'https://tpscr.com/content?currency=usd&trs=483263&shmarker=692183&locale=en&limit=6&powered_by=true&primary=%230085FF&promo_id=4044&campaign_id=100', {}, loaded, failed);
    useEffect(() => {
        const onChoice = event => {
            setConsent(event.detail);
            setIsLoading(event.detail === 'yes');
        };
        window.addEventListener('travel-partner-choice', onChoice);
        return () => window.removeEventListener('travel-partner-choice', onChoice);
    }, []);

    return (
        <div className="w-full flex justify-center">
            {isLoading && (
                <div className="flex items-center justify-center min-h-[400px]">
                    <div className="text-gray-500">Loading flight destinations...</div>
                </div>
            )}
            {!isLoading && consent !== 'yes' && <p className="py-6 text-center text-sm text-gray-600">Allow optional partner widgets above to load flight destinations.</p>}
            <div
                ref={containerRef}
                className="min-h-[400px]"
                style={{
                    pointerEvents: 'auto',
                    position: 'relative',
                    zIndex: 1
                }}
            ></div>
        </div>
    );
}
