import Link from 'next/link';

import { linkStyle } from '@/components/auth/constants';
import { PASSWORD_FORGOT_HREF } from '@/lib/routes';
import { cn } from '@/lib/utils';

const ForgotPasswordLink: React.FC = () => {
  return (
    <Link
      href={PASSWORD_FORGOT_HREF}
      className={cn(linkStyle, 'inline-block')}
      data-analytics-click="signin_forgot_password_link"
      data-analytics-feature="auth"
      data-analytics-location="signin_form"
    >
      忘記密碼
    </Link>
  );
};

export default ForgotPasswordLink;
