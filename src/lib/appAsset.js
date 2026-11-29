export const appAsset = (path) => `${import.meta.env.BASE_URL}${String(path).replace(/^\/+/, '')}`;
