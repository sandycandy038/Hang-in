export function getDisplayedPresenceStatus(profile, onlineUserIds = new Set()) {
  const savedStatus = profile?.social_links?.presence_status;
  if (savedStatus === 'offline' || savedStatus === 'dnd' || savedStatus === 'idle') return savedStatus;
  return profile?.id && onlineUserIds.has(profile.id) ? 'online' : 'offline';
}
