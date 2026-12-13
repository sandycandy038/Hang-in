import { supabase } from '../supabaseClient';

const MAX_TELEGRAM_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|ogg|wav|x-wav|aac|webm|flac))$/i;

export async function uploadToTelegram(file, { name } = {}) {
  if (!file) throw new Error('Choose a file to upload.');
  const mediaType = (file.type || '').split(';', 1)[0].trim();
  if (!ALLOWED_MEDIA_TYPES.test(mediaType)) {
    throw new Error('Supported files: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV, MP3, M4A, OGG, WAV, AAC, and FLAC.');
  }
  if (file.size > MAX_TELEGRAM_DOWNLOAD_BYTES) {
    throw new Error('This file is over Telegram’s 20 MB display limit.');
  }

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session?.access_token) throw new Error('Sign in before uploading media.');

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) throw new Error('Supabase is not configured.');

  const form = new FormData();
  form.append('file', file, name || file.name || 'upload');
  const response = await fetch(`${supabaseUrl}/functions/v1/telegram-media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, apikey: anonKey },
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Telegram upload failed (${response.status}).`);
  if (!result.url) throw new Error('Telegram did not return a media link.');
  return result.url;
}
