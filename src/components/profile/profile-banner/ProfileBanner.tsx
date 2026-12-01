import type { FC, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface ProfileBannerProps {
  className?: string;
  children?: ReactNode;
}

/**
 * Pale blue-violet cover strip above the profile header (Design Hub
 * public-profile / mentee-profile): 76px tall, 72px at 767px and below.
 */
export const ProfileBanner: FC<ProfileBannerProps> = ({
  className,
  children,
}) => {
  return (
    <div
      className={cn(
        'relative h-[72px] bg-[linear-gradient(105deg,hsl(var(--color-profile-cover-1)),hsl(var(--color-profile-cover-2))_52%,hsl(var(--color-profile-cover-3)))] md:h-[76px]',
        className
      )}
    >
      {children}
    </div>
  );
};
