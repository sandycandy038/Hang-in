const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization || !supabaseUrl || !anonKey) return json({ error: 'Sign in before translating messages.' }, 401);

  let body: { text?: unknown; targetLanguage?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Request body must be valid JSON.' }, 400); }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const targetLanguage = typeof body.targetLanguage === 'string' ? body.targetLanguage : '';
  if (!text || text.length > 5000) return json({ error: 'Message text must be between 1 and 5000 characters.' }, 400);
  if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(targetLanguage)) return json({ error: 'Choose a valid target language.' }, 400);

  let authResponse: Response;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: authorization, apikey: anonKey } });
  } catch (error) {
    console.error('Could not verify translation request:', error);
    return json({ error: 'Could not verify your session. Please try again.' }, 502);
  }
  if (!authResponse.ok) return json({ error: 'Sign in again before translating messages.' }, 401);

  let translationResponse: Response;
  try {
    translationResponse = await fetch('https://translate.cutie.dating/translate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, source: 'auto', target: targetLanguage, format: 'text' }),
    });
  } catch (error) {
    console.error('LibreTranslate request failed:', error);
    return json({ error: 'The free translation service could not be reached. Please try again.' }, 502);
  }
  if (!translationResponse.ok) {
    console.error('LibreTranslate returned status:', translationResponse.status);
    return json({ error: 'The free translation service could not translate this message.' }, 502);
  }
  const result = await translationResponse.json().catch(() => null);
  const translatedText = result?.data?.translations?.[0]?.translatedText;
  const libreTranslatedText = result?.translatedText || translatedText;
  if (typeof libreTranslatedText !== 'string' || !libreTranslatedText.trim()) return json({ error: 'The free translation service returned no translated text.' }, 502);
  return json({ translatedText: libreTranslatedText });
});
