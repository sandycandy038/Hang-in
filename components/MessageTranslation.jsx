import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Languages } from 'lucide-react';
import { supabase } from '../supabaseClient';

export default function MessageTranslation({ text, targetLanguage }) {
  const { t } = useTranslation();
  const [translation, setTranslation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const matches = translation?.source === text && translation?.target === targetLanguage;
  const visible = matches && translation.visible;

  const toggleTranslation = async () => {
    setError('');
    if (matches) {
      setTranslation((current) => ({ ...current, visible: !current.visible }));
      return;
    }
    setLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('translate-message', {
        body: { text, targetLanguage },
      });
      if (invokeError) throw invokeError;
      if (!data?.translatedText) throw new Error(t('translation_unavailable'));
      setTranslation({ source: text, target: targetLanguage, text: data.translatedText, visible: true });
    } catch (requestError) {
      setError(requestError?.message || t('translation_unavailable'));
    } finally {
      setLoading(false);
    }
  };

  if (!text?.trim() || text.length > 5000 || /^https?:\/\//i.test(text.trim())) return null;

  return (
    <div className="mt-1">
      <button type="button" disabled={loading} onClick={toggleTranslation} className="inline-flex min-h-7 items-center gap-1.5 text-[11px] font-bold text-indigo-300 hover:text-indigo-200 disabled:opacity-60">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Languages className="h-3.5 w-3.5" />}
        {loading ? t('translating_message') : t(visible ? 'hide_translation' : 'translate_message')}
      </button>
      {visible && <p className="whitespace-pre-wrap break-words text-xs leading-5 text-slate-400">{translation.text}</p>}
      {error && <p role="alert" className="text-[11px] text-rose-300">{t('translation_unavailable')}</p>}
    </div>
  );
}
