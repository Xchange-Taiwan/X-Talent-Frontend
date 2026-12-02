import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProfileEditChapterNav } from './ProfileEditChapterNav';

describe('ProfileEditChapterNav (#959)', () => {
  it('renders Mentor chapter labels with 服務與專長 and scrolls to clicked target', () => {
    const scrollSpy = vi.fn();
    const target = document.createElement('div');
    target.id = 'mentor-expertise';
    target.scrollIntoView = scrollSpy;
    document.body.appendChild(target);

    try {
      render(<ProfileEditChapterNav isMentor={true} />);

      expect(
        screen.getByRole('button', { name: '服務與專長' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: '交流偏好' })
      ).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '服務與專長' }));
      expect(scrollSpy).toHaveBeenCalledTimes(1);
    } finally {
      document.body.removeChild(target);
    }
  });

  it('matches the Design Hub metrics: 152px column, 44px items, solid brand-50 active state (#1007)', () => {
    render(<ProfileEditChapterNav isMentor={false} activeChapterId="about" />);

    const nav = screen.getByTestId('profile-edit-chapter-nav');
    expect(nav).toHaveClass('lg:w-[152px]');
    expect(nav).not.toHaveClass('xl:w-48');
    // The page header is no longer sticky, so the nav sits just under the
    // site header, plus the announcement banner when it shows.
    expect(nav).toHaveClass(
      'top-[calc(var(--header-height,70px)_+_var(--banner-height,0px))]',
      'lg:top-[calc(var(--header-height,70px)_+_30px_+_var(--banner-height,0px))]'
    );
    // The 2px ring gutter of the scrolling strip is cancelled by a negative
    // margin, so items line up with the content edge (x=85 at 1280).
    expect(nav.querySelector('ul')).toHaveClass(
      'p-0.5',
      '-mx-0.5',
      'lg:m-0',
      'lg:p-0'
    );

    const active = screen.getByRole('button', { name: '關於我' });
    const inactive = screen.getByRole('button', { name: '基本資料' });
    expect(active).toHaveAttribute('aria-current', 'location');

    for (const item of [active, inactive]) {
      // 390px horizontal nav: 48px / 13px; desktop: 44px / 14px, radius 8.
      expect(item).toHaveClass(
        'min-h-12',
        'text-13',
        'lg:min-h-11',
        'lg:text-sm',
        'rounded-lg'
      );
    }
    expect(active).toHaveClass('bg-brand-50', 'pl-3', 'font-semibold');
    expect(active).not.toHaveClass('bg-brand-100/55');
    expect(inactive).toHaveClass('font-normal');
    expect(inactive).not.toHaveClass('font-medium');
  });

  it('renders Mentee chapter labels with 交流偏好', () => {
    render(<ProfileEditChapterNav isMentor={false} />);

    expect(
      screen.getByRole('button', { name: '交流偏好' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '服務與專長' })
    ).not.toBeInTheDocument();
  });
});
