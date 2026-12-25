import { useEffect, useRef } from 'react';

const SCRIPT_ID = 'cloudflare-turnstile-api';

export default function TurnstileCaptcha({ onToken, resetKey = 0 }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return undefined;
    let disposed = false;
    const renderWidget = () => {
      if (disposed || !window.turnstile || !containerRef.current || widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        callback: (token) => onTokenRef.current?.(token),
        'expired-callback': () => onTokenRef.current?.(''),
        'error-callback': () => onTokenRef.current?.(''),
      });
    };

    let script = document.getElementById(SCRIPT_ID);
    if (window.turnstile) renderWidget();
    else {
      if (!script) {
        script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
    }

    return () => {
      disposed = true;
      script?.removeEventListener('load', renderWidget);
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (widgetIdRef.current !== null && window.turnstile) {
      onTokenRef.current?.('');
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!siteKey) {
    return <p role="alert" className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-3 py-2 text-center text-[11px] text-amber-200">CAPTCHA setup is required before account access is available.</p>;
  }

  return <div ref={containerRef} className="flex min-h-[66px] justify-center" />;
}
