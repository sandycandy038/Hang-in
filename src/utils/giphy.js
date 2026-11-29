// Shared GIPHY API key already used by DirectMessages.
export const GIPHY_API_KEY = 'F2qDlUZM15imetwYusgcrEtzUDs4dPpn';

export async function searchGiphy(query = '') {
  const endpoint = query.trim()
    ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=24&rating=g`
    : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=24&rating=g`;
  const response = await fetch(endpoint);
  if (!response.ok) throw new Error('GIPHY search is unavailable right now.');
  const payload = await response.json();
  return (payload.data || []).map((gif) => ({
    id: gif.id,
    url: gif.images?.fixed_height?.url || gif.images?.downsized_medium?.url || gif.images?.original?.url,
    preview: gif.images?.fixed_width_small?.url || gif.images?.fixed_height_small?.url || gif.images?.fixed_height?.url,
    title: gif.title || 'GIF',
  })).filter((gif) => gif.url);
}
