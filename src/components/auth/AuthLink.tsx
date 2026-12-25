import Link from 'next/link';

import { linkStyle } from '@/components/auth/constants';

interface AuthLinkProps {
  prefixText?: string;
  text?: string;
  href?: string;
  className?: string;
  /** GA `button_id`, set by the form that uses this link (X-Tracker #1035). */
  analyticsId?: string;
  /** GA `button_location`, e.g. `signin_form`. */
  analyticsLocation?: string;
}

export default function AuthLink({
  prefixText = '',
  text = '',
  href = '',
  className = '',
  analyticsId,
  analyticsLocation,
}: AuthLinkProps) {
  return (
    <p className="text-text-secondary text-center">
      {prefixText}{' '}
      <Link
        href={href}
        className={`${linkStyle} ${className}`}
        data-analytics-click={analyticsId}
        data-analytics-feature={analyticsId ? 'auth' : undefined}
        data-analytics-location={analyticsId ? analyticsLocation : undefined}
      >
        {text}
      </Link>
    </p>
  );
}
