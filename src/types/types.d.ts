import { DefaultSession } from 'next-auth';

import type { PersonalLink } from '@/lib/profile/socialLinks';

export type { PersonalLink };

declare module 'next-auth' {
  interface User {
    id?: string;
    token?: string;
    refreshToken?: string;
    onBoarding?: boolean;
    name?: string | null;
    avatar?: string | null;
    avatarUpdatedAt?: number;
    isMentor?: boolean;
    jobTitle?: string;
    company?: string;
    personalLinks?: PersonalLink[];
    msg?: string;
    /** NextAuth provider id: 'credentials' = XC, 'custom-google-token' = Google */
    provider?: string;
  }

  interface Session {
    user: Omit<User, 'token' | 'refreshToken'> & DefaultSession['user'];
    accessToken?: string;
    error?: 'RefreshTokenError';
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    token?: string;
    refreshToken?: string;
    email?: string | null;
    onBoarding?: boolean;
    name?: string | null;
    avatar?: string | null;
    avatarUpdatedAt?: number;
    isMentor?: boolean;
    jobTitle?: string;
    company?: string;
    personalLinks?: PersonalLink[];
    msg?: string;
    provider?: string;
    error?: 'RefreshTokenError';
  }
}
