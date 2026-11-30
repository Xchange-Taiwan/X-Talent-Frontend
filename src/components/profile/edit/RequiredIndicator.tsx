import React from 'react';

interface RequiredIndicatorProps {
  show?: boolean;
  /** `prefix` renders "* " before a label; `suffix` renders " *" after it. */
  position?: 'prefix' | 'suffix';
}

export const RequiredIndicator = ({
  show = true,
  position = 'prefix',
}: RequiredIndicatorProps) => {
  if (!show) return null;
  if (position === 'suffix') {
    return (
      <span className="text-status-error-default ml-1" aria-hidden="true">
        *
      </span>
    );
  }
  return (
    <span className="text-status-error-default" aria-hidden="true">
      *{' '}
    </span>
  );
};
