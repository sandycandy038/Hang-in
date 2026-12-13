const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, range',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range, Content-Type',
  'Access-Control-Max-Age': '86400',
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav',
  'audio/aac', 'audio/webm', 'audio/flac',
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
    const mediaType = file.type.split(';', 1)[0].trim().toLowerCase();
    if (!ALLOWED_TYPES.has(mediaType)) return json({ error: 'This media type is not supported.' }, 415);
    if (file.size < 1 || file.size > MAX_FILE_SIZE) return json({ error: 'Files must be between 1 byte and 20 MB.' }, 413);

    const quotaResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/telegram_media_reserve_upload`, {
      method: 'POST',
      headers: { Authorization: authorization, apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_bytes: file.size }),
    });
    if (!quotaResponse.ok) {
      const quotaError = await quotaResponse.json().catch(() => null);
      const message = typeof quotaError?.message === 'string' ? quotaError.message : 'Upload limit reached. Try again tomorrow.';
      return json({ error: message }, quotaResponse.status === 401 ? 401 : 429);
    }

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

    const message = telegramResult.result?.message || telegramResult.result;
    // Telegram may classify an uploaded audio file as audio or voice instead of document.
    const storedFile = message?.document
      || message?.audio
      || message?.voice
      || message?.video
      || message?.video_note
      || message?.animation
      || message?.sticker
      || message?.photo?.at(-1);
    if (!storedFile?.file_id) {
      const returnedFields = Object.keys(message || {}).filter((key) => !['caption', 'text', 'entities'].includes(key));
      console.error('Telegram accepted upload without a recognized file_id. Returned fields:', returnedFields.join(', ') || '(none)');
      return json({ error: `Telegram accepted the upload but returned no usable file id (fields: ${returnedFields.join(', ') || 'none'}).` }, 502);
    }

    const publicUrl = new URL(`${supabaseUrl}/functions/v1/telegram-media`);
    publicUrl.searchParams.set('file_id', storedFile.file_id);
    publicUrl.searchParams.set('type', mediaType);
    publicUrl.searchParams.set('name', file.name || 'upload');
    return json({ url: publicUrl.toString(), file_id: storedFile.file_id, type: file.type });
  }

  if (request.method === 'GET' || request.method === 'HEAD') {
    const fileId = new URL(request.url).searchParams.get('file_id');
    const contentType = (new URL(request.url).searchParams.get('type') || 'application/octet-stream').split(';', 1)[0].trim().toLowerCase();
    const name = new URL(request.url).searchParams.get('name') || 'media';
    if (!fileId || fileId.length > 1024) return json({ error: 'A valid file id is required.' }, 400);
    if (!ALLOWED_TYPES.has(contentType)) return json({ error: 'This media type is not supported.' }, 415);

    const fileInfoResponse = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`);
    const fileInfo = await fileInfoResponse.json().catch(() => null);
    const path = fileInfo?.result?.file_path;
    if (!fileInfoResponse.ok || !fileInfo?.ok || !path) return json({ error: 'This Telegram file is unavailable.' }, 404);

    // Telegram's file endpoint doesn't reliably preserve byte ranges. Safari and
    // several mobile audio players require a correct 206 response to play media.
    const fileResponse = await fetch(`https://api.telegram.org/file/bot${botToken}/${path}`);
    if (!fileResponse.ok || !fileResponse.body) return json({ error: 'Could not retrieve the Telegram file.' }, 502);
    const safeName = name.replace(/[\r\n"\\]/g, '_').slice(0, 120);
    const fileBytes = new Uint8Array(await fileResponse.arrayBuffer());
    const rangeHeader = request.headers.get('Range');
    let responseBytes = fileBytes;
    let responseStatus = 200;
    let contentRange = '';
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { ...corsHeaders, 'Content-Range': `bytes */${fileBytes.length}`, 'Accept-Ranges': 'bytes' } });
      const start = match[1] ? Number(match[1]) : Math.max(0, fileBytes.length - Number(match[2]));
      const end = match[2] && match[1] ? Math.min(Number(match[2]), fileBytes.length - 1) : fileBytes.length - 1;
      if (start >= fileBytes.length || end < start) return new Response(null, { status: 416, headers: { ...corsHeaders, 'Content-Range': `bytes */${fileBytes.length}`, 'Accept-Ranges': 'bytes' } });
      responseBytes = fileBytes.slice(start, end + 1);
      contentRange = `bytes ${start}-${end}/${fileBytes.length}`;
      responseStatus = 206;
    }
    const mediaHeaders = new Headers({
      ...corsHeaders,
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(responseBytes.length),
    });
    if (contentRange) mediaHeaders.set('Content-Range', contentRange);
    return new Response(request.method === 'HEAD' ? null : responseBytes, {
      status: responseStatus,
      headers: mediaHeaders,
    });
  }

  return json({ error: 'Method not allowed.' }, 405);
});
