import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import type { MentorFeedbackItem } from '@/types/feedback';

import { MentorFeedbackSection } from './MentorFeedbackSection';

// X-Tracker #1053: mentor profile feedback interactions are tracked via
// declarative data-analytics-* attributes only.

const longContent = ['第一行', '第二行', '第三行', '第四行', '第五行'].join(
  '\n'
);

function review(id: string, content = '短評價'): MentorFeedbackItem {
  return {
    id,
    authorName: '測**',
    rating: 8,
    content,
    createdAt: '2026-10-28T10:00:00Z',
  };
}

function payloadOf(element: Element) {
  return getAnalyticsClickPayloadFromElement(element);
}

describe('MentorFeedbackSection analytics (#1053)', () => {
  it('tags the expand/collapse toggle with the action about to happen', () => {
    render(
      <MentorFeedbackSection
        items={[review('r1', longContent)]}
        totalRatingCount={1}
        ratingAverage={8}
      />
    );

    const toggle = screen.getByRole('button', { name: /查看更多/ });
    expect(payloadOf(toggle)).toEqual(
      expect.objectContaining({
        buttonId: 'profile_feedback_expand_toggle',
        location: 'profile_feedback',
        feature: 'profile',
        metadata: expect.objectContaining({ action: 'expand' }),
      })
    );

    fireEvent.click(toggle);

    const collapse = screen.getByRole('button', { name: /收合/ });
    expect(payloadOf(collapse)?.metadata).toEqual(
      expect.objectContaining({ action: 'collapse' })
    );
  });

  it('tags non-current page buttons with the target page number and leaves the current page untagged', () => {
    render(
      <MentorFeedbackSection
        items={[review('r1'), review('r2')]}
        totalRatingCount={6}
        ratingAverage={8}
        page={1}
        pageSize={2}
        onPageChange={vi.fn()}
      />
    );

    const current = screen.getByRole('button', { name: '第 1 頁' });
    expect(current).not.toHaveAttribute('data-analytics-click');
    expect(payloadOf(current)).toBeNull();

    const page2 = screen.getByRole('button', { name: '第 2 頁' });
    expect(payloadOf(page2)).toEqual(
      expect.objectContaining({
        buttonId: 'profile_feedback_page_click',
        location: 'profile_feedback',
        feature: 'profile',
        metadata: expect.objectContaining({ page_number: '2' }),
      })
    );
    expect(
      payloadOf(screen.getByRole('button', { name: '第 3 頁' }))?.metadata
    ).toEqual(expect.objectContaining({ page_number: '3' }));
  });

  it('does not report page clicks while loading (buttons disabled)', () => {
    render(
      <MentorFeedbackSection
        items={[review('r1'), review('r2')]}
        totalRatingCount={6}
        page={1}
        pageSize={2}
        isLoading
        onPageChange={vi.fn()}
      />
    );

    expect(payloadOf(screen.getByRole('button', { name: '第 2 頁' }))).toBe(
      null
    );
  });

  it('tags the error-state retry button', () => {
    render(
      <MentorFeedbackSection
        items={[]}
        totalRatingCount={0}
        error="評價載入失敗"
        onRetry={vi.fn()}
      />
    );

    expect(
      payloadOf(screen.getByRole('button', { name: '重新載入' }))
    ).toEqual(
      expect.objectContaining({
        buttonId: 'profile_feedback_retry',
        location: 'profile_feedback_error',
        feature: 'profile',
      })
    );
  });

  it('tags the empty-state retry button with a separate location', () => {
    render(
      <MentorFeedbackSection
        items={[]}
        totalRatingCount={3}
        onRetry={vi.fn()}
      />
    );

    expect(
      payloadOf(screen.getByRole('button', { name: '重新載入' }))
    ).toEqual(
      expect.objectContaining({
        buttonId: 'profile_feedback_retry',
        location: 'profile_feedback_empty',
        feature: 'profile',
      })
    );
  });
});
