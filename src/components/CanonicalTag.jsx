import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isAssistant, travelBuild } from '../services';

export function CanonicalTag() {
    const location = useLocation();

    useEffect(() => {
        document.querySelectorAll('link[rel="canonical"]').forEach(tag => tag.remove());

        // Create new canonical tag with current URL
        const canonical = document.createElement('link');
        canonical.rel = 'canonical';
        const home = ['/', '/index.html', '/travel', '/travel/'].includes(location.pathname);
        const path = home ? '/' : location.pathname;
        const origin = travelBuild || !isAssistant(location.pathname)
            ? 'https://travel.westleylabs.com'
            : 'https://gubbu.westleylabs.com';
        canonical.href = `${origin}${path}`;
        document.head.appendChild(canonical);

        // Cleanup function
        return () => canonical.remove();
    }, [location.pathname]);

    return null; // This component doesn't render anything
}
