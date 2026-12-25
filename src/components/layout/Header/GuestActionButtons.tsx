'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { type ResolvedIdentity } from '@/lib/auth/sessionHint';
import {
  buildDesktopGuestAuth,
  getNavAnalyticsAttributes,
  type HeaderLinkDescriptor,
} from '@/lib/navigation/headerNavigationModel';

import { AuthHintGate } from './AuthHintGate';

const DEFAULT_DESKTOP_GUEST_AUTH = buildDesktopGuestAuth();

export type GuestActionButtonsProps = {
  identity?: ResolvedIdentity;
  signup?: HeaderLinkDescriptor;
  signin?: HeaderLinkDescriptor;
};

/**
 * The "註冊" and "登入" button pair shown in the header for guests: rendered in
 * both the desktop and the mobile / tablet header (#1061). Below `sm` the
 * buttons use 12px side padding, sit 8px apart (`-mr-1` against the 12px gap,
 * so the signed-in header keeps its spacing) and never shrink: 註冊 + 登入 +
 * the menu button fit at 320px (the logo gives way instead).
 *
 * Pre-hydration (`unknown`), `<AuthHintGate>` wraps them in ADR-0001 CSS
 * selectors so they appear flash-free when `data-auth-state="guest"`. Once
 * resolved to `confirmed-guest`, they render directly; for logged-in states,
 * `<AuthHintGate>` unmounts them.
 */
export function GuestActionButtons({
  identity,
  signup = DEFAULT_DESKTOP_GUEST_AUTH.signup,
  signin = DEFAULT_DESKTOP_GUEST_AUTH.signin,
}: GuestActionButtonsProps): JSX.Element | null {
  return (
    <AuthHintGate
      when={['guest']}
      identity={identity}
      display="flex"
      className="items-center gap-3"
    >
      <Button
        variant="outline"
        className="border-brand-500 text-brand-500 hover:text-brand-500 shrink-0 max-sm:-mr-1 max-sm:px-3"
        asChild
      >
        <Link
          href={signup.href}
          aria-current={signup.isCurrent ? 'page' : undefined}
          {...getNavAnalyticsAttributes(signup.analytics)}
        >
          {signup.label}
        </Link>
      </Button>

      {/* Shared primary colours (#1010); the header keeps its flat hover. */}
      <Button
        className="hover:bg-action-primary shrink-0 max-sm:-mr-1 max-sm:px-3"
        asChild
      >
        <Link
          href={signin.href}
          aria-current={signin.isCurrent ? 'page' : undefined}
          {...getNavAnalyticsAttributes(signin.analytics)}
        >
          {signin.label}
        </Link>
      </Button>
    </AuthHintGate>
  );
}
