import { fireEvent, render, screen, within } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog } from '@/components/ui/dialog';
import type { Reservation } from '@/types/reservation';

import { MeetingFeedbackHeader } from './MeetingFeedbackHeader';

const sampleReservation = fromPartial<Reservation>({
  id: 'hdr-1',
  name: 'Emily Chen',
  avatar: undefined,
  date: '2026/10/20',
  time: '19:00–19:30',
});

describe('MeetingFeedbackHeader', () => {
  it('renders single Mentee session summary with Clarity masking, initials fallback, and close button', () => {
    const onCloseOrSkipClick = vi.fn();

    render(
      <MeetingFeedbackHeader
        activeReservation={sampleReservation}
        queueItems={[sampleReservation]}
        queueIndex={0}
        variant="mentee"
        isSubmitting={false}
        isTransitioningCard={false}
        tooltipDismissSignal={0}
        onSkipTooltipOpenChange={() => {}}
        onCloseOrSkipClick={onCloseOrSkipClick}
      />
    );

    const header = screen.getByTestId('feedback-mentor-header');
    const nameNode = within(header).getByText('Emily Chen');
    expect(nameNode).toHaveAttribute('data-clarity-mask', 'true');
    expect(within(header).getByText('EC')).toBeInTheDocument();
    expect(
      within(header).getByText('2026/10/20 · 19:00–19:30')
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('feedback-dialog-title')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '關閉回饋視窗' }));
    expect(onCloseOrSkipClick).toHaveBeenCalledTimes(1);
  });

  it('renders Mentor single-session title row (確認會談) without duplicating close button', () => {
    render(
      <MeetingFeedbackHeader
        activeReservation={sampleReservation}
        queueItems={[sampleReservation]}
        queueIndex={0}
        variant="mentor"
        isSubmitting={false}
        isTransitioningCard={false}
        tooltipDismissSignal={0}
        onSkipTooltipOpenChange={() => {}}
        onCloseOrSkipClick={() => {}}
      />
    );

    expect(screen.getByTestId('feedback-dialog-title')).toHaveTextContent(
      '確認會談'
    );
    expect(
      screen.queryByTestId('feedback-title-row-spacer')
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: '關閉回饋視窗' })
    ).toHaveLength(1);
  });

  it('edit mode (#1024): puts the 編輯回饋 dialog title row with the only close button above the mentor info', () => {
    const onCloseOrSkipClick = vi.fn();

    render(
      <Dialog open>
        <MeetingFeedbackHeader
          activeReservation={sampleReservation}
          queueItems={[sampleReservation]}
          queueIndex={0}
          variant="edit"
          isSubmitting={false}
          isTransitioningCard={false}
          tooltipDismissSignal={0}
          onSkipTooltipOpenChange={() => {}}
          onCloseOrSkipClick={onCloseOrSkipClick}
        />
      </Dialog>
    );

    const title = screen.getByRole('heading', { level: 2, name: '編輯回饋' });
    expect(title).toHaveAttribute('data-testid', 'feedback-dialog-title');
    // Design Hub #731 edit-feedback: 20px / 700 / 28px title.
    expect(title).toHaveClass('text-xl', 'font-bold', 'text-text-primary');
    expect(title).not.toHaveClass('text-lg', 'leading-none');
    // Design Hub #731 mobile centres the title; from sm up it is left-aligned.
    expect(title).toHaveClass('flex-1', 'text-center', 'sm:text-left');
    // A close-button-sized spacer on the left keeps the title truly centred
    // on phones, and disappears from sm up.
    const spacer = screen.getByTestId('feedback-title-row-spacer');
    expect(spacer).toHaveAttribute('aria-hidden', 'true');
    expect(spacer).toHaveClass('size-7', 'sm:hidden');
    expect(spacer.nextElementSibling).toBe(title);

    const mentorHeader = screen.getByTestId('feedback-mentor-header');
    expect(
      title.compareDocumentPosition(mentorHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    const closeButtons = screen.getAllByRole('button', {
      name: '關閉回饋視窗',
    });
    expect(closeButtons).toHaveLength(1);
    expect(mentorHeader).not.toContainElement(closeButtons[0]!);

    fireEvent.click(closeButtons[0]!);
    expect(onCloseOrSkipClick).toHaveBeenCalledTimes(1);
  });

  it('renders multi-session queue counter, segmented progress bar states, and skip tooltip button', () => {
    const item2 = fromPartial<Reservation>({
      ...sampleReservation,
      id: 'hdr-2',
      name: 'Alex Wang',
    });
    const item3 = fromPartial<Reservation>({
      ...sampleReservation,
      id: 'hdr-3',
      name: 'Sarah Lin',
    });
    const onCloseOrSkipClick = vi.fn();

    render(
      <MeetingFeedbackHeader
        activeReservation={item2}
        queueItems={[sampleReservation, item2, item3]}
        queueIndex={1}
        variant="queue"
        isSubmitting={false}
        isTransitioningCard={false}
        tooltipDismissSignal={0}
        onSkipTooltipOpenChange={() => {}}
        onCloseOrSkipClick={onCloseOrSkipClick}
      />
    );

    expect(screen.getByTestId('feedback-queue-counter')).toHaveTextContent(
      '第 2／3 場'
    );
    const progressBar = screen.getByTestId('feedback-queue-progressbar');
    expect(progressBar.children[0]).toHaveAttribute('data-state', 'completed');
    expect(progressBar.children[0]).toHaveClass('bg-brand-200');
    expect(progressBar.children[1]).toHaveAttribute('data-state', 'current');
    expect(progressBar.children[1]).toHaveClass('bg-brand-700');
    expect(progressBar.children[2]).toHaveAttribute('data-state', 'upcoming');
    expect(progressBar.children[2]).toHaveClass('bg-background-border');

    const skipBtn = screen.getByRole('button', {
      name: '略過 Alex Wang 這場回饋',
    });
    fireEvent.mouseEnter(skipBtn);
    expect(screen.getByTestId('feedback-skip-tooltip')).toHaveTextContent(
      '略過這場，下次登入再提醒；也可到歷史紀錄填寫。'
    );

    fireEvent.click(skipBtn);
    expect(onCloseOrSkipClick).toHaveBeenCalledTimes(1);
  });
});
