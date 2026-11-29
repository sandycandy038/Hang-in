const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
]);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const chatId = Deno.env.get('TELEGRAM_STORAGE_CHAT_ID');
  if (!botToken || !chatId) return json({ error: 'Telegram storage is not configured on the server.' }, 503);

  if (request.method === 'POST') {
    const authorization = request.headers.get('Authorization');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!authorization || !supabaseUrl || !anonKey) return json({ error: 'Sign in before uploading media.' }, 401);

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: anonKey },
    });
    if (!authResponse.ok) return json({ error: 'Your session expired. Please sign in again.' }, 401);

    let form: FormData;
    try { form = await request.formData(); }
    catch { return json({ error: 'Upload must use multipart form data.' }, 400); }
    const file = form.get('file');
    if (!(file instanceof File)) return json({ error: 'No file was supplied.' }, 400);
    if (!ALLOWED_TYPES.has(file.type)) return json({ error: 'This media type is not supported.' }, 415);
    if (file.size < 1 || file.size > MAX_FILE_SIZE) return json({ error: 'Files must be between 1 byte and 20 MB.' }, 413);

    const telegramForm = new FormData();
    telegramForm.set('chat_id', chatId);
    telegramForm.set('document', file, file.name || 'upload');
    let telegramResponse: Response;
    try {
      telegramResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
        method: 'POST',
        body: telegramForm,
      });
    } catch {
      return json({ error: 'Could not connect to Telegram. Try again shortly.' }, 502);
    }
    const telegramResult = await telegramResponse.json().catch(() => null);
    if (!telegramResponse.ok || !telegramResult?.ok) {
      console.error('Telegram rejected media upload:', telegramResult?.description || telegramResponse.status);
      return json({ error: 'Telegram could not store this file. Check the bot and storage chat setup.' }, 502);
    }

    const message = telegramResult.result;
    const storedFile = message?.document || message?.video || message?.animation || message?.photo?.at(-1);
    if (!storedFile?.file_id) return json({ error: 'Telegram did not return a usable file.' }, 502);

    const publicUrl = new URL(`${supabaseUrl}/functions/v1/telegram-media`);
    publicUrl.searchParams.set('file_id', storedFile.file_id);
    publicUrl.searchParams.set('type', file.type);
    publicUrl.searchParams.set('name', file.name || 'upload');
    return json({ url: publicUrl.toString(), file_id: storedFile.file_id, type: file.type });
  }

  if (request.method === 'GET') {
    const fileId = new URL(request.url).searchParams.get('file_id');
    const contentType = new URL(request.url).searchParams.get('type') || 'application/octet-stream';
    const name = new URL(request.url).searchParams.get('name') || 'media';
    if (!fileId || fileId.length > 1024) return json({ error: 'A valid file id is required.' }, 400);
    if (!ALLOWED_TYPES.has(contentType)) return json({ error: 'This media type is not supported.' }, 415);

    const fileInfoResponse = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`);
    const fileInfo = await fileInfoResponse.json().catch(() => null);
    const path = fileInfo?.result?.file_path;
    if (!fileInfoResponse.ok || !fileInfo?.ok || !path) return json({ error: 'This Telegram file is unavailable.' }, 404);

    const fileResponse = await fetch(`https://api.telegram.org/file/bot${botToken}/${path}`);
    if (!fileResponse.ok || !fileResponse.body) return json({ error: 'Could not retrieve the Telegram file.' }, 502);
    const safeName = name.replace(/[\r\n"\\]/g, '_').slice(0, 120);
    return new Response(fileResponse.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'Cache-Control': 'public, max-age=3600, s-maxage=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return json({ error: 'Method not allowed.' }, 405);
});
