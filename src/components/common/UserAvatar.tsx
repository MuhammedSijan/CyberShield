import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
  photoURL?: string | null;
  name?: string;
  guestMode?: boolean;
  size?: 'sm' | 'lg';
  className?: string;
}

export function getAvatarInitials(name?: string, guestMode = false): string {
  if (guestMode) return 'G';
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function isValidAvatarUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https:\/\/[^\s]+$/i.test(trimmed);
}

/**
 * Displays Google/Firebase account photos with `no-referrer` protection and
 * automatic graceful fallback to a circular initials avatar whenever the remote
 * image URL is absent, invalid, blocked, or fails to load.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  photoURL,
  name,
  guestMode = false,
  size = 'sm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  const dimensions = size === 'lg' ? 'h-20 w-20 text-2xl' : 'h-7 w-7 text-xs';
  const showImage = !guestMode && !imgFailed && isValidAvatarUrl(photoURL);

  if (showImage && photoURL) {
    return (
      <img
        src={photoURL.trim()}
        alt={name || 'Account avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dimensions} rounded-full object-cover border border-[#343840] bg-[#17191D] shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Account initials'}
      className={`${dimensions} rounded-full bg-[#24272D] border border-[#343840] text-[#A8A0C8] flex items-center justify-center font-mono font-semibold shrink-0 select-none ${className}`}
    >
      {getAvatarInitials(name, guestMode)}
    </div>
  );
};
