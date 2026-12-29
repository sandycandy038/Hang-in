import { useCallback, useEffect, useRef, useState } from 'react';

const SCRIPT_ID = 'cloudflare-turnstile-api';

export default function TurnstileCaptcha({ onToken, onTokenRef: tokenRef, resetKey = 0 }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const [loadError, setLoadError] = useState(false);
  const [widgetErrorCode, setWidgetErrorCode] = useState('');
  const [isReady, setIsReady] = useState(false);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || import.meta.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;

  const renderWidget = useCallback(() => {
    if (!window.turnstile || !containerRef.current || widgetIdRef.current !== null) return;
    try {
      setLoadError(false);
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        callback: (token) => {
          setLoadError(false);
          setWidgetErrorCode('');
          onTokenRef.current?.(token);
          tokenRef.current = token;
        },
        'expired-callback': () => { onTokenRef.current?.(''); tokenRef.current = ''; },
        'error-callback': (errorCode) => {
          onTokenRef.current?.('');
          tokenRef.current = '';
          setWidgetErrorCode(String(errorCode || ''));
          setLoadError(true);
        },
      });
      setIsReady(true);
    } catch (error) {
      console.error('Turnstile could not render:', error);
      setLoadError(true);
    }
  }, [siteKey]);

  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return undefined;
    let disposed = false;
    setLoadError(false);
    setIsReady(false);
    let script = document.getElementById(SCRIPT_ID);
    const timeout = window.setTimeout(() => {
      if (!disposed && widgetIdRef.current === null) setLoadError(true);
    }, 12000);
    if (window.turnstile) renderWidget();
    else {
      if (!script) {
        script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.addEventListener('error', () => { if (!disposed) setLoadError(true); }, { once: true });
        document.head.appendChild(script);
      }
      if (script.dataset.loaded === 'true') renderWidget();
      else {
        script.addEventListener('load', () => {
          script.dataset.loaded = 'true';
          renderWidget();
        }, { once: true });
        script.addEventListener('error', () => { if (!disposed) setLoadError(true); }, { once: true });
      }
    }

    return () => {
      disposed = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      window.clearTimeout(timeout);
    };
  }, [siteKey, renderWidget]);

  useEffect(() => {
    if (widgetIdRef.current !== null && window.turnstile) {
      onTokenRef.current?.('');
      tokenRef.current = '';
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey, tokenRef]);

  if (!siteKey) {
    return <p role="alert" className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-3 py-2 text-center text-[11px] text-amber-200">CAPTCHA setup is required before account access is available.</p>;
  }

  return <div className="space-y-1">
    <div ref={containerRef} className="flex min-h-[66px] justify-center" />
    {loadError && <p role="alert" className="text-center text-[11px] text-rose-300">تعذر إكمال CAPTCHA. تحققي من صحة المفتاح وإضافة نطاق هذا الموقع إلى قائمة النطاقات المسموح بها في Cloudflare Turnstile.{widgetErrorCode && ` (رمز الخطأ: ${widgetErrorCode})`}</p>}
    {!loadError && !isReady && <p role="status" className="text-center text-[11px] text-slate-400">جاري تحميل اختبار التحقق…</p>}
  </div>;
}
