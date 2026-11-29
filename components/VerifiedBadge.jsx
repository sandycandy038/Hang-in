import { BadgeCheck } from 'lucide-react';

const DEFAULT_BADGE_COLOR = '#60A5FA';

export default function VerifiedBadge({ profile, size = 'h-4 w-4', className = '' }) {
  if (!profile?.is_verified) return null;
  const color = /^#[0-9a-f]{6}$/i.test(profile.verification_badge_color || '')
    ? profile.verification_badge_color
    : DEFAULT_BADGE_COLOR;

  return (
    <BadgeCheck
      className={`inline-block shrink-0 ${size} ${className}`}
      style={{ color }}
      aria-label="Verified account"
      title="Verified account"
    />
  );
}
