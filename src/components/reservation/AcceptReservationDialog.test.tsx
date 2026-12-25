import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import { buildReservationFixture } from '@/lib/reservation/reservationProjection';
import type { Reservation } from '@/types/reservation';

import AcceptReservationDialog from './AcceptReservationDialog';
vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: vi.fn(),
  };
});

vi.mock('@/components/ui/use-toast', async () => {
  const { useToastMockFactory } = await import('@/test/mocks/useToast');
  return useToastMockFactory();
});

describe('AcceptReservationDialog', () => {
  const mockReservation: Reservation = {
    id: 'res-201',
    name: 'Carol Mentee',
    roleLine: 'Mentee',
    date: '2026-07-26',
    time: '11:00 AM – 11:30 AM',
    dtstart: Math.floor(new Date('2026-07-26T11:00:00Z').getTime() / 1000),
    dtend: Math.floor(new Date('2026-07-26T11:30:00Z').getTime() / 1000),
    messages: [],
    menteeMessage: { content: '想請教職涯規劃的問題。' },
    scheduleId: 201,
    version: 1,
    senderUserId: 'user-mentee',
    participantUserId: 'user-mentor',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the trigger at the shared 44px button height, level with 拒絕 (#1061)', () => {
    render(<AcceptReservationDialog reservation={mockReservation} />);

    const trigger = screen.getByRole('button', { name: '接受' });
    expect(trigger).toHaveClass('h-11');
    expect(trigger).not.toHaveClass('h-9');
  });

  it('renders the counterparty name and mentee message once opened', () => {
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));

    expect(screen.getByText('Carol Mentee')).toBeInTheDocument();
    expect(screen.getByText('想請教職涯規劃的問題。')).toBeInTheDocument();
  });

  it('renders the counterparty name as a profile link when myUserId is provided', () => {
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));

    const nameLink = screen.getByRole('link', { name: 'Carol Mentee' });
    expect(nameLink).toHaveAttribute('href', '/profile/user-mentee');
  });

  it('renders the counterparty name as plain text (no link) when myUserId is not provided', () => {
    render(<AcceptReservationDialog reservation={mockReservation} />);

    fireEvent.click(screen.getByRole('button', { name: '接受' }));

    expect(
      screen.queryByRole('link', { name: 'Carol Mentee' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Carol Mentee')).toBeInTheDocument();
  });

  it('uses pre-projected profileHref/menteeMessage when available and resolves unprojected thread messages cleanly (#932)', () => {
    const preProjected = buildReservationFixture({
      id: 'res-proj-201',
      name: 'Projected Mentee',
      senderUserId: 'user-mentee',
      participantUserId: 'user-mentor',
      viewerRole: 'MENTOR',
      myUserId: 'user-mentor',
      messages: [{ content: '預先投影的學員提問', role: 'MENTEE' }],
    });

    const { unmount } = render(
      <AcceptReservationDialog
        reservation={preProjected}
        myUserId="user-mentor"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));
    expect(
      screen.getByRole('link', { name: 'Projected Mentee' })
    ).toHaveAttribute('href', '/profile/user-mentee');
    expect(screen.getByText('預先投影的學員提問')).toBeInTheDocument();
    unmount();

    const unprojectedCancelled: Reservation = {
      ...mockReservation,
      cancelledBy: 'MENTEE',
      messages: [
        { content: '原始預約問題', role: 'MENTEE' },
        { content: '取消原因不應當成提問', role: 'MENTEE' },
      ],
      menteeMessage: { content: '取消原因不應當成提問', role: 'MENTEE' },
    };

    render(
      <AcceptReservationDialog
        reservation={unprojectedCancelled}
        myUserId="user-mentor"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));
    expect(screen.getByText('原始預約問題')).toBeInTheDocument();
    expect(screen.queryByText('取消原因不應當成提問')).not.toBeInTheDocument();
  });

  it('closes the dialog when clicking the profile link under non-submitting state', () => {
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const nameLink = screen.getByRole('link', { name: 'Carol Mentee' });
    fireEvent.click(nameLink);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables the trigger button when disabled is true', () => {
    render(<AcceptReservationDialog reservation={mockReservation} disabled />);

    expect(screen.getByRole('button', { name: '接受' })).toBeDisabled();
  });

  it('marks the confirm 接受 busy (primary fill) while onAccept is pending (#1010)', async () => {
    let resolveAccept: (value: unknown) => void = () => {};
    const onAccept = vi.fn(
      () => new Promise((resolve) => (resolveAccept = resolve))
    );
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
        onAccept={onAccept}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));
    const buttons = screen.getAllByRole('button', { name: '接受' });
    const confirm = buttons[buttons.length - 1];
    expect(confirm).not.toHaveAttribute('aria-busy');

    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(confirm).toHaveClass('aria-busy:disabled:bg-action-primary');

    await act(async () => {
      resolveAccept({ ok: true });
    });
  });

  it('calls onAccept with the trimmed reply message', async () => {
    const onAccept = vi.fn();
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
        onAccept={onAccept}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));

    const acceptButtons = screen.getAllByRole('button', { name: '接受' });
    fireEvent.click(acceptButtons[acceptButtons.length - 1]);

    expect(onAccept).toHaveBeenCalledWith({ id: 'res-201', message: '' });
  });

  it('validates reply against quickReplyFormSchema, showing inline error and disabling submit when exceeding 500 characters', () => {
    const onAccept = vi.fn();
    render(
      <AcceptReservationDialog
        reservation={mockReservation}
        myUserId="user-mentor"
        onAccept={onAccept}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '接受' }));
    fireEvent.click(screen.getByText('附上回覆訊息（選填）'));

    const textarea = screen.getByPlaceholderText(
      '例如：屆時於 Google Meet 見,請先準備一份履歷。'
    );
    fireEvent.change(textarea, { target: { value: 'A'.repeat(501) } });

    expect(screen.getByText('回覆訊息請勿超過 500 字')).toBeInTheDocument();

    const acceptButtons = screen.getAllByRole('button', { name: '接受' });
    const confirmButton = acceptButtons[acceptButtons.length - 1];
    expect(confirmButton).toBeDisabled();

    fireEvent.click(confirmButton);
    expect(onAccept).not.toHaveBeenCalled();

    // Trimming down to <= 500 characters clears the error and re-enables accept
    fireEvent.change(textarea, { target: { value: '  期待見面！  ' } });
    expect(
      screen.queryByText('回覆訊息請勿超過 500 字')
    ).not.toBeInTheDocument();
    expect(confirmButton).not.toBeDisabled();

    fireEvent.click(confirmButton);
    expect(onAccept).toHaveBeenCalledWith({
      id: 'res-201',
      message: '期待見面！',
    });
  });

  describe('click analytics (X-Tracker #1031)', () => {
    it('labels the confirm, dismiss and reply-toggle clicks with reservation_id and source_role, never the reply text', () => {
      render(
        <AcceptReservationDialog
          reservation={mockReservation}
          myUserId="user-mentor"
        />
      );
      fireEvent.click(screen.getByRole('button', { name: '接受' }));
      const dialog = screen.getByRole('dialog');
      const base = {
        location: 'accept_reservation_dialog',
        feature: 'reservation',
        metadata: { source_role: 'mentor', reservation_id: 'res-201' },
      };

      expect(
        getAnalyticsClickPayloadFromElement(
          within(dialog).getByRole('button', { name: '接受' })
        )
      ).toEqual({ buttonId: 'reservation_accept_confirm', ...base });
      expect(
        getAnalyticsClickPayloadFromElement(
          within(dialog).getByRole('button', { name: '取消' })
        )
      ).toEqual({ buttonId: 'reservation_accept_dismiss', ...base });
      expect(
        getAnalyticsClickPayloadFromElement(
          within(dialog).getByRole('button', { name: '附上回覆訊息（選填）' })
        )
      ).toEqual({ buttonId: 'reservation_reply_message_open', ...base });
    });

    it('never attaches the typed reply text to the confirm click', () => {
      render(
        <AcceptReservationDialog
          reservation={mockReservation}
          myUserId="user-mentor"
        />
      );
      fireEvent.click(screen.getByRole('button', { name: '接受' }));
      const dialog = screen.getByRole('dialog');
      fireEvent.click(
        within(dialog).getByRole('button', { name: '附上回覆訊息（選填）' })
      );
      fireEvent.change(within(dialog).getByRole('textbox'), {
        target: { value: '週五見，請先準備履歷' },
      });

      const payload = getAnalyticsClickPayloadFromElement(
        within(dialog).getByRole('button', { name: '接受' })
      );
      expect(payload?.buttonId).toBe('reservation_accept_confirm');
      expect(JSON.stringify(payload)).not.toContain('週五見');
    });

    it('sends no confirm click while the dialog is disabled', () => {
      render(
        <AcceptReservationDialog
          reservation={mockReservation}
          myUserId="user-mentor"
          disabled
        />
      );
      // The trigger itself is disabled, so nothing is clickable or tracked.
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '接受' })
        )
      ).toBeNull();
    });

    it('sends no confirm, dismiss or reply-toggle click while the accept is submitting', async () => {
      render(
        <AcceptReservationDialog
          reservation={mockReservation}
          myUserId="user-mentor"
          onAccept={() => new Promise(() => {})}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: '接受' }));
      const dialog = screen.getByRole('dialog');
      await act(async () => {
        fireEvent.click(within(dialog).getByRole('button', { name: '接受' }));
      });

      for (const name of ['接受', '取消', '附上回覆訊息（選填）']) {
        expect(
          getAnalyticsClickPayloadFromElement(
            within(dialog).getByRole('button', { name })
          )
        ).toBeNull();
      }
    });
  });
});
