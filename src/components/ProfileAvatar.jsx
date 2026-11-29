import React, { useEffect, useState } from 'react';
import { AVATAR_SHOP } from '../data/avatarShop';
import { supabase } from '../supabaseClient';

const storyAvailability = new Map();

async function hasActiveStory(userId) {
  const cached = storyAvailability.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;
  const promise = supabase.from('user_stories').select('id').eq('user_id', userId).gt('expires_at', new Date().toISOString()).limit(1)
    .then(({ data, error }) => !error && !!data?.length).catch(() => false);
  storyAvailability.set(userId, { promise, expiresAt: Date.now() + 30_000 });
  return promise;
}

export default function ProfileAvatar({ profile, size = 40, className = '', onOpenStories, storyBadge = false, viewerId, onClick, rounded = 'rounded-full' }) {
  const decoration = AVATAR_SHOP.find((item) => item.id === profile?.social_links?.avatar_decoration);
  const name = profile?.username || 'Member';
  const [hasStory, setHasStory] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!storyBadge || !profile?.id || profile.id === viewerId) { setHasStory(false); return undefined; }
    hasActiveStory(profile.id).then((value) => { if (!cancelled) setHasStory(value); });
    return () => { cancelled = true; };
  }, [storyBadge, profile?.id, viewerId]);
  const avatarImage = <img src={profile?.avatar_url || `${import.meta.env.BASE_URL}hangin-icon.png`} alt={name} className={`h-full w-full object-cover ${rounded}`} />;
  return <span className={`relative inline-flex shrink-0 ${className}`} style={{ width: size, height: size }}>
    {decoration ? <span className={`absolute inset-[14%] block overflow-hidden bg-[#16161e] ${rounded}`}>{avatarImage}</span> : <span className={`absolute inset-0 block overflow-hidden border border-white/10 bg-[#16161e] ${rounded}`}>{avatarImage}</span>}
    {decoration && <img src={decoration.src} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-contain" />}
    {onClick && <button type="button" onClick={(event) => { event.stopPropagation(); onClick(event); }} aria-label={`Open ${name} profile`} className={`absolute inset-0 z-[2] ${rounded}`} />}
    {storyBadge && hasStory && onOpenStories && <button type="button" onClick={(event) => { event.stopPropagation(); onOpenStories(profile?.id); }} title={`Open ${name}'s story`} aria-label={`Open ${name}'s story`} className="absolute -right-1 -top-1 z-10 grid h-5 w-5 place-items-center rounded-full border border-[#15151c] bg-fuchsia-500 text-[11px] text-white shadow">✦</button>}
  </span>;
}
