import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { FieldLengthCounter } from './FieldLengthCounter';
import { RequiredIndicator } from './RequiredIndicator';

interface Values {
  name: string;
  about: string;
}

let formRef: UseFormReturn<Values> | null = null;

function Harness() {
  const form = useForm<Values>({
    defaultValues: { name: 'Jack', about: '' },
  });
  formRef = form;
  return (
    <>
      <FieldLengthCounter control={form.control} name="name" max={20} />
      <FieldLengthCounter control={form.control} name="about" />
    </>
  );
}

describe('FieldLengthCounter', () => {
  it('shows len / max with a max and "len 字" without one, and updates live', () => {
    render(<Harness />);
    expect(screen.getByText('4 / 20')).toBeInTheDocument();
    expect(screen.getByText('0 字')).toBeInTheDocument();

    act(() => {
      formRef?.setValue('about', '你好世界');
    });
    expect(screen.getByText('4 字')).toBeInTheDocument();
  });
});

describe('RequiredIndicator', () => {
  it('renders a prefix star by default and a suffix star on request', () => {
    const { container, rerender } = render(<RequiredIndicator />);
    expect(container.textContent).toBe('* ');
    rerender(<RequiredIndicator position="suffix" />);
    expect(container.textContent).toBe('*');
    expect(container.querySelector('span')).toHaveClass('ml-1');
    rerender(<RequiredIndicator show={false} />);
    expect(container.textContent).toBe('');
  });
});

describe('FieldLengthCounter tone (#1007)', () => {
  function Toned({ className }: { className?: string }) {
    const form = useForm<Values>({
      defaultValues: { name: 'Jack', about: '' },
    });
    return (
      <FieldLengthCounter
        control={form.control}
        name="name"
        max={20}
        className={className}
      />
    );
  }

  it('keeps the tertiary colour by default and accepts an override', () => {
    const { rerender } = render(<Toned />);
    expect(screen.getByText('4 / 20')).toHaveClass('text-text-tertiary');

    rerender(<Toned className="text-text-secondary" />);
    expect(screen.getByText('4 / 20')).toHaveClass('text-text-secondary');
    expect(screen.getByText('4 / 20')).not.toHaveClass('text-text-tertiary');
  });
});
