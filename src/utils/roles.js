export const isWebsiteOwner = (role) => String(role ?? '').trim().toLowerCase() === 'owner';
