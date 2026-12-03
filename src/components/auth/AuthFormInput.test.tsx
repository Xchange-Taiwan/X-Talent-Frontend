import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { Form } from '@/components/ui/form';

import AuthFormInput from './AuthFormInput';

function Harness() {
  const form = useForm<{ password: string }>({
    defaultValues: { password: '' },
  });
  return (
    <Form {...form}>
      <AuthFormInput
        name="password"
        label="密碼"
        placeholder="請輸入密碼"
        type="password"
        control={form.control}
        autocomplete="current-password"
      />
    </Form>
  );
}

describe('AuthFormInput password toggle focus (#1010 QA)', () => {
  it('uses a single no-offset ring with rounded corners so it does not cut the input border', () => {
    render(<Harness />);
    const toggle = screen.getByRole('button', { name: '顯示密碼' });
    expect(toggle).toHaveClass('focus-visible:ring-2');
    expect(toggle).toHaveClass('focus-visible:ring-offset-0');
    expect(toggle).toHaveClass('rounded-xl');
    expect(toggle).not.toHaveClass('focus-visible:ring-offset-2');
    expect(toggle).not.toHaveClass('rounded-sm');
  });
});
