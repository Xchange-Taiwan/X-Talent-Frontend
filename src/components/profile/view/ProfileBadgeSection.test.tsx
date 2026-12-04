import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProfileBadgeSection } from './ProfileBadgeSection';

describe('ProfileBadgeSection', () => {
  it('renders nothing when items is empty', () => {
    const { container } = render(
      <ProfileBadgeSection title="領域技術" items={[]} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders title and tags correctly with default Badge variant', () => {
    const items = [
      { subject_group: 'group-1', subject: 'React' },
      { subject_group: 'group-2', subject: 'TypeScript' },
    ];

    render(<ProfileBadgeSection title="領域技術" items={items} />);

    expect(screen.getByText('領域技術')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
  });

  it('renders a 14px/500 h3 subheading with brand and subtle chips both 12px / min 30px spaced 8px apart (#1006, #1012)', () => {
    const items = [{ subject_group: 'g-1', subject: '履歷健檢' }];
    const { rerender } = render(
      <ProfileBadgeSection
        title="我能提供的服務"
        items={items}
        tone="brand"
        subheading
      />
    );

    const heading = screen.getByRole('heading', {
      level: 3,
      name: '我能提供的服務',
    });
    expect(heading).toHaveClass('text-sm', 'font-medium', 'mb-3');
    expect(heading).not.toHaveClass('font-semibold');

    const brandChip = screen.getByText('履歷健檢');
    expect(brandChip).toHaveClass(
      'min-h-[30px]',
      'px-3',
      'py-[5px]',
      'text-xs',
      'leading-[18px]',
      'rounded-[20px]',
      'font-normal',
      'bg-brand-100',
      'text-brand-700'
    );
    expect(brandChip).not.toHaveClass('min-h-10');
    expect(brandChip).not.toHaveClass('text-sm');
    expect(brandChip).not.toHaveClass('px-[18px]');
    expect(brandChip.parentElement).toHaveClass('gap-2');

    rerender(
      <ProfileBadgeSection
        title="專業能力"
        items={items}
        tone="subtle"
        subheading
      />
    );
    const subtleChip = screen.getByText('履歷健檢');
    expect(subtleChip).toHaveClass(
      'h-[30px]',
      'text-xs',
      'font-normal',
      'text-text-secondary',
      'bg-background-white',
      'border',
      'border-background-border',
      'rounded-[20px]'
    );
  });
});
