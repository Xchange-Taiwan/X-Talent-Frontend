import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';

import { Form } from '@/components/ui/form';
import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import { SignUpSchema } from '@/schemas/auth';

import TermsOfServiceCheckbox from './TermsOfServiceCheckbox';

// X-Tracker #1059: do people open the legal pages while signing up?

function Harness() {
  const form = useForm<z.infer<typeof SignUpSchema>>({
    resolver: zodResolver(SignUpSchema),
  });
  return (
    <Form {...form}>
      <TermsOfServiceCheckbox control={form.control} />
    </Form>
  );
}

describe('TermsOfServiceCheckbox analytics (#1059)', () => {
  it.each([
    ['隱私權政策', 'signup_privacy_link'],
    ['服務條款', 'signup_terms_link'],
  ])('tags %s', (name, buttonId) => {
    render(<Harness />);
    expect(
      getAnalyticsClickPayloadFromElement(screen.getByRole('link', { name }))
    ).toMatchObject({ buttonId, location: 'signup_form', feature: 'auth' });
  });
});
