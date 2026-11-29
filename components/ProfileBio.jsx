import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const MENTION_PATTERN = /@([A-Za-z0-9_.-]{2,32})/g;

export default function ProfileBio({ text, className = '' }) {
  const [profilesByUsername, setProfilesByUsername] = useState({});
  const usernames = useMemo(() => [...new Set(
    [...String(text || '').matchAll(MENTION_PATTERN)].map((match) => match[1].toLowerCase()),
  )], [text]);

  useEffect(() => {
    let cancelled = false;
    if (!usernames.length) {
      setProfilesByUsername({});
      return () => { cancelled = true; };
    }

    supabase.from('profiles').select('id, username').in('username', usernames).then(({ data, error }) => {
      if (cancelled || error) return;
      setProfilesByUsername(Object.fromEntries((data || []).map((profile) => [profile.username.toLowerCase(), profile])));
    });

    return () => { cancelled = true; };
  }, [usernames]);

  const parts = String(text || '').split(MENTION_PATTERN);
  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (index % 2 === 0) return <span key={`text-${index}`}>{part}</span>;
        const profile = profilesByUsername[part.toLowerCase()];
        if (!profile) return <span key={`mention-${index}`}>@{part}</span>;
        return <Link key={`mention-${index}`} to={`/user/${profile.id}`} className="rounded bg-indigo-400/10 px-1 font-semibold text-indigo-200 hover:bg-indigo-400/20 hover:underline">@{part}</Link>;
      })}
    </span>
  );
}
