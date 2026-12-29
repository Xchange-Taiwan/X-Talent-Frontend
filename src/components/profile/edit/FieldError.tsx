import React from 'react';

/** Error line under a picker (`role="alert"`), or nothing. */
export function FieldError({
  message,
  id,
}: {
  message: string | null;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="text-status-error-default text-sm font-medium"
    >
      {message}
    </p>
  );
}
