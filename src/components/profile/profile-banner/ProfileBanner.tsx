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
        'bg-profile-cover relative h-[72px] md:h-[76px]',
        className
      )}
    >
      {children}
    </div>
  );
};
