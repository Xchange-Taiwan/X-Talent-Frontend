import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import {
  buildReservationFixture,
  resolveReservationViewer,
} from '@/lib/reservation/reservationProjection';
import {
  acceptReservation,
  rejectOrCancelReservation,
} from '@/services/reservations';
import type { Reservation } from '@/types/reservation';

import { ReservationList } from './ReservationList';
vi.mock('@/lib/reservation/reservationProjection', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/lib/reservation/reservationProjection')
    >();
  return {
    ...actual,
    resolveReservationViewer: vi.fn(actual.resolveReservationViewer),
  };
});

vi.mock('next-auth/react', async () => {
  const { nextAuthMockFactory } = await import('@/test/mocks/nextAuth');
  return nextAuthMockFactory();
});

// Mock dialogs to render a simple button for callback execution
vi.mock('@/components/reservation/AcceptReservationDialog', () => ({
  __esModule: true,
  default: ({
    onAccept,
    reservation,
    disabled,
  }: {
    onAccept: (payload: { id: string; message: string }) => void;
    reservation: Reservation;
    disabled?: boolean;
  }) => (
    <button
      data-testid="accept-btn"
      disabled={disabled}
      onClick={() =>
        onAccept({ id: reservation.id, message: 'Accept Message' })
      }
    >
      Accept Button
    </button>
  ),
}));

vi.mock('@/components/reservation/RejectReservationDialog', () => ({
  __esModule: true,
  default: ({
    onReject,
    reservation,
    disabled,
  }: {
    onReject: (payload: { id: string; reason: string }) => void;
    reservation: Reservation;
    disabled?: boolean;
  }) => (
    <button
      data-testid="reject-btn"
      disabled={disabled}
      onClick={() => onReject({ id: reservation.id, reason: 'Reject Reason' })}
    >
      Reject Button
    </button>
  ),
}));

vi.mock('@/components/reservation/CancelReservationDialog', () => ({
  __esModule: true,
  default: ({
    onConfirmCancel,
    reservation,
    disabled,
    sourceRole,
  }: {
    onConfirmCancel: (payload: { id: string; reason: string }) => void;
    reservation: Reservation;
    disabled?: boolean;
    sourceRole?: string;
  }) => (
    <button
      data-testid="cancel-btn"
      data-source-role={sourceRole}
      disabled={disabled}
      onClick={() =>
        onConfirmCancel({ id: reservation.id, reason: 'Cancel Reason' })
      }
    >
      Cancel Button
    </button>
  ),
}));

vi.mock('@/components/reservation/ReservationConversationDialog', () => ({
  __esModule: true,
  default: () => <div data-testid="conversation-dialog" />,
}));

// Mock the reservation mutation module interface
const {
  mockAcceptReservation,
  mockRejectOrCancelReservation,
  mockSubmitReservationFeedback,
  mockToast,
} = vi.hoisted(() => {
  return {
    mockAcceptReservation: vi.fn().mockResolvedValue(undefined),
    mockRejectOrCancelReservation: vi.fn().mockResolvedValue(undefined),
    mockSubmitReservationFeedback: vi.fn().mockResolvedValue(undefined),
    mockToast: vi.fn(),
  };
});

vi.mock('@/services/reservations', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/reservations')>();
  return {
    ...actual,
    submitReservationFeedback: mockSubmitReservationFeedback,
    acceptReservation: mockAcceptReservation,
    rejectOrCancelReservation: mockRejectOrCancelReservation,
  };
});

// Mock toast and other modules
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

vi.mock('@/lib/monitoring', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/monitoring')>();
  return {
    ...actual,
    captureFlowFailure: vi.fn(),
    captureApiFailure: vi.fn(),
  };
});

vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: vi.fn(),
  };
});

// Mock ReservationCard for fully isolated testing
vi.mock('./ReservationCard', () => ({
  ReservationCard: ({
    headerAction,
    feedbackToggle,
    feedbackContent,
    actions,
    footer,
    item,
    profileHref,
  }: {
    headerAction?: React.ReactNode;
    feedbackToggle?: React.ReactNode;
    feedbackContent?: React.ReactNode;
    actions?: React.ReactNode;
    footer?: React.ReactNode;
    item: { id: string; name: string };
    profileHref?: string;
  }) => (
    <div
      data-testid={`reservation-card-${item.id}`}
      data-profile-href={profileHref}
    >
      <div data-testid={`header-action-${item.id}`}>{headerAction}</div>
      {item.name}
      {feedbackContent}
      <div data-testid={`feedback-toggle-${item.id}`}>{feedbackToggle}</div>
      {footer}
      <div data-testid={`bottom-actions-${item.id}`}>{actions}</div>
    </div>
  ),
}));

const mockReservation = {
  id: 'res-abc',
  name: 'Test Partner',
  roleLine: 'Designer',
  date: 'Mon, Jan 01, 2024',
  time: '10:00 am – 11:00 am',
  messages: [],
  scheduleId: 101,
  dtstart: 1700000000,
  dtend: 1700003600,
  senderUserId: 'user-123',
  participantUserId: 'user-456',
  version: 0,
};

describe('ReservationList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls acceptReservation when accepting in pending-mentor variant', async () => {
    render(
      <ReservationList
        items={[mockReservation]}
        variant="pending-mentor"
        sourceRole="mentor"
        myUserId="user-123"
      />
    );

    const acceptBtn = screen.getByTestId('accept-btn');
    fireEvent.click(acceptBtn);

    await waitFor(() => {
      expect(acceptReservation).toHaveBeenCalledTimes(1);
      expect(acceptReservation).toHaveBeenCalledWith({
        message: 'Accept Message',
        reservation: mockReservation,
        myUserId: 'user-123',
        myRole: 'mentor',
      });
    });
  });

  it('calls rejectOrCancelReservation when rejecting in pending-mentor variant', async () => {
    render(
      <ReservationList
        items={[mockReservation]}
        variant="pending-mentor"
        sourceRole="mentor"
        myUserId="user-123"
      />
    );

    const rejectBtn = screen.getByTestId('reject-btn');
    fireEvent.click(rejectBtn);

    await waitFor(() => {
      expect(rejectOrCancelReservation).toHaveBeenCalledTimes(1);
      expect(rejectOrCancelReservation).toHaveBeenCalledWith({
        text: 'Reject Reason',
        reservation: mockReservation,
        myUserId: 'user-123',
        myRole: 'mentor',
      });
    });
  });

  it('calls rejectOrCancelReservation when cancelling in pending-mentee variant', async () => {
    render(
      <ReservationList
        items={[mockReservation]}
        variant="pending-mentee"
        sourceRole="mentee"
        myUserId="user-123"
      />
    );

    const cancelBtn = screen.getByTestId('cancel-btn');
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(rejectOrCancelReservation).toHaveBeenCalledTimes(1);
      expect(rejectOrCancelReservation).toHaveBeenCalledWith({
        text: 'Cancel Reason',
        reservation: mockReservation,
        myUserId: 'user-123',
        myRole: 'mentee',
      });
    });
  });

  it('calls rejectOrCancelReservation when cancelling in upcoming variant', async () => {
    render(
      <ReservationList
        items={[mockReservation]}
        variant="upcoming"
        sourceRole="mentor"
        myUserId="user-123"
      />
    );

    const cancelBtn = screen.getByTestId('cancel-btn');
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(rejectOrCancelReservation).toHaveBeenCalledTimes(1);
      expect(rejectOrCancelReservation).toHaveBeenCalledWith({
        text: 'Cancel Reason',
        reservation: mockReservation,
        myUserId: 'user-123',
        myRole: 'mentor',
      });
    });
  });

  it('disables dialog buttons while the mutation request is in-flight to prevent double submission', async () => {
    let resolveMutation: () => void = () => {};
    const mutationPromise = new Promise<void>((resolve) => {
      resolveMutation = resolve;
    });
    mockAcceptReservation.mockReturnValueOnce(mutationPromise);

    render(
      <ReservationList
        items={[mockReservation]}
        variant="pending-mentor"
        sourceRole="mentor"
        myUserId="user-123"
      />
    );

    const acceptBtn = screen.getByTestId('accept-btn');
    const rejectBtn = screen.getByTestId('reject-btn');

    expect(acceptBtn).not.toBeDisabled();
    expect(rejectBtn).not.toBeDisabled();

    // Trigger accept mutation
    fireEvent.click(acceptBtn);

    // During the in-flight mutation, BOTH buttons should be disabled for this item!
    expect(acceptBtn).toBeDisabled();
    expect(rejectBtn).toBeDisabled();

    // Resolve the mutation
    await act(async () => {
      resolveMutation();
    });

    await waitFor(() => {
      expect(acceptBtn).not.toBeDisabled();
      expect(rejectBtn).not.toBeDisabled();
    });
  });

  // Counterparty resolution, the self-guard, and profile-link invalidation
  // conditions are all owned and tested by resolveReservationViewer
  // (src/lib/reservation/reservationProjection.test.ts) - this is a single
  // thin rendering-level check that ReservationList actually forwards
  // whatever the model resolves.
  it('forwards the resolved profileHref from resolveReservationViewer to the card', () => {
    render(
      <ReservationList
        items={[mockReservation]}
        variant="upcoming"
        sourceRole="mentee"
        myUserId="user-123" // matches senderUserId
      />
    );

    const card = screen.getByTestId('reservation-card-res-abc');
    expect(card).toHaveAttribute('data-profile-href', '/profile/user-456');
  });

  describe('Empty State guidance & CTA (#806)', () => {
    it.each([
      [
        'upcoming' as const,
        '目前還沒有即將到來的預約，立即前往導師池尋找適合的導師吧！',
      ],
      [
        'pending-mentee' as const,
        '目前還沒有等待回覆的預約，前往導師池探索並向導師提出預約申請吧！',
      ],
      [
        'history' as const,
        '目前還沒有歷史預約紀錄，前往導師池展開你的第一場職涯交流吧！',
      ],
    ])(
      'renders contextual mentee empty state and "前往尋找導師" CTA link to /mentor-pool for %s tab',
      (variant, expectedCopy) => {
        render(
          <ReservationList
            items={[]}
            variant={variant}
            sourceRole="mentee"
            myUserId="user-123"
          />
        );

        expect(screen.getByText('目前尚無資料')).toBeInTheDocument();
        expect(screen.getByText(expectedCopy)).toBeInTheDocument();

        const ctaLink = screen.getByRole('link', { name: '前往尋找導師' });
        expect(ctaLink).toHaveAttribute('href', '/mentor-pool');
      }
    );

    it.each([
      [
        'upcoming' as const,
        '目前還沒有即將到來的預約，前往個人頁面確認或新增可預約時段，讓學員更容易找到你！',
      ],
      [
        'pending-mentor' as const,
        '目前還沒有待您回覆的預約申請，前往個人頁面管理可預約時段以提升預約率！',
      ],
      [
        'history' as const,
        '目前還沒有歷史預約紀錄，前往個人頁面設定可預約時段，開始你的導師交流之旅吧！',
      ],
    ])(
      'renders contextual mentor empty state and "管理可預約時段" CTA link to /profile/:id for %s tab',
      (variant, expectedCopy) => {
        render(
          <ReservationList
            items={[]}
            variant={variant}
            sourceRole="mentor"
            myUserId="mentor-789"
          />
        );

        expect(screen.getByText('目前尚無資料')).toBeInTheDocument();
        expect(screen.getByText(expectedCopy)).toBeInTheDocument();

        const ctaLink = screen.getByRole('link', { name: '管理可預約時段' });
        expect(ctaLink).toHaveAttribute('href', '/profile/mentor-789');
      }
    );

    it('omits the mentor profile CTA link when myUserId is undefined', () => {
      render(
        <ReservationList
          items={[]}
          variant="upcoming"
          sourceRole="mentor"
          myUserId={undefined}
        />
      );

      expect(screen.getByText('目前尚無資料')).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: '管理可預約時段' })
      ).not.toBeInTheDocument();
    });
  });

  describe('load-more failure (#1018)', () => {
    it('shows a 載入失敗 hint and turns the load-more button into 重試 when the last page failed', () => {
      const onLoadMore = vi.fn();
      render(
        <ReservationList
          items={[mockReservation]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
          hasMore
          onLoadMore={onLoadMore}
          loadMoreError
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent(
        '載入失敗，請再試一次'
      );
      expect(
        screen.queryByRole('button', { name: '載入更多' })
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '重試' }));
      expect(onLoadMore).toHaveBeenCalledTimes(1);
    });

    it('keeps the plain 載入更多 button and no alert when nothing failed', () => {
      render(
        <ReservationList
          items={[mockReservation]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
          hasMore
          onLoadMore={vi.fn()}
        />
      );

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '載入更多' })
      ).toBeInTheDocument();
    });
  });

  describe('history feedback card states & collapsible toggles (#730 / #734 / #731)', () => {
    it('renders 填寫回饋 button in top-right only when nextStep === "ANSWER" and falls back to 已結束 when feedback is absent', () => {
      const answerItem: Reservation = {
        ...mockReservation,
        id: 'hist-answer',
        senderUserId: 'user-123',
        participantUserId: 'mentor-99',
        feedback: {
          meetingHappened: null,
          rating: null,
          nextStep: 'ANSWER',
        },
      };
      const noFeedbackItem: Reservation = {
        ...mockReservation,
        id: 'hist-fallback',
        name: 'Fallback Mentor',
        senderUserId: 'user-123',
        participantUserId: 'mentor-98',
      };

      render(
        <ReservationList
          items={[answerItem, noFeedbackItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );

      expect(screen.getAllByRole('button', { name: '填寫回饋' })).toHaveLength(
        1
      );
      expect(screen.getAllByText('已結束')).toHaveLength(1);
    });

    it('defaults rated cards to collapsed 查看回饋 ⌄ and 評價未公開 ⌄, expands on click to show rating/notice & #731 編輯, and shows 未進行 for absent sessions', () => {
      const items: Reservation[] = [
        {
          ...mockReservation,
          id: 'hist-public',
          name: 'Public Mentor',
          feedback: {
            meetingHappened: true,
            rating: {
              rating: 10,
              content: '公開好評內容',
              createdAt: 1760000000,
              updatedAt: 1760000000,
              authorName: '王＊明',
              isPublic: true,
            },
            nextStep: null,
          },
        },
        {
          ...mockReservation,
          id: 'hist-private',
          name: 'Unpublicized Mentor',
          feedback: {
            meetingHappened: false,
            rating: {
              rating: 8,
              content: '未公開評論',
              createdAt: 1760000000,
              updatedAt: 1760000000,
              authorName: '王＊明',
              isPublic: false,
            },
            nextStep: null,
          },
        },
        {
          ...mockReservation,
          id: 'hist-not-happened',
          name: 'Absent Mentor',
          feedback: {
            meetingHappened: false,
            rating: null,
            nextStep: null,
          },
        },
      ];

      render(
        <ReservationList
          items={items}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );

      // Default collapsed
      const viewFeedbackBtn = screen.getByRole('button', { name: '查看回饋' });
      expect(viewFeedbackBtn).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('公開好評內容')).not.toBeInTheDocument();
      expect(screen.queryByText('尚未公開')).not.toBeInTheDocument();

      expect(screen.getByText('評價未公開')).toBeInTheDocument();
      const expandUnpubBtn = screen.getByRole('button', {
        name: '展開評價未公開說明',
      });
      expect(expandUnpubBtn).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByTestId('reservation-feedback-unpublicized')
      ).not.toBeInTheDocument();

      expect(screen.getByText('未進行')).toBeInTheDocument();

      // Expand public rating & unpublicized rating
      fireEvent.click(viewFeedbackBtn);
      expect(viewFeedbackBtn).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('10 / 10')).toBeInTheDocument();
      expect(screen.getByText('公開好評內容')).toBeInTheDocument();

      fireEvent.click(expandUnpubBtn);
      expect(
        screen.getByRole('button', { name: '收合評價未公開說明' })
      ).toHaveAttribute('aria-expanded', 'true');
      expect(
        screen.getByTestId('reservation-feedback-unpublicized').textContent
      ).toContain(
        '這場會談已被標註沒有進行，因此評價不會公開；如有疑問可以透過回饋表單聯繫我們。'
      );

      // #731: Both rated cards expose 編輯 once expanded, absent card does not, and 刪除 never exists
      expect(screen.getAllByRole('button', { name: '編輯' })).toHaveLength(2);
      expect(
        screen.queryByRole('button', { name: /刪除/ })
      ).not.toBeInTheDocument();
    });

    it('puts the 已評價 / 已取消 badges in the header slot and 查看回饋 in the bottom feedbackToggle slot (#1012)', () => {
      render(
        <ReservationList
          items={[
            {
              ...mockReservation,
              id: 'hist-rated-1012',
              name: 'Rated Mentor',
              feedback: {
                meetingHappened: true,
                rating: {
                  rating: 10,
                  content: '底部展開的回饋',
                  createdAt: 1760000000,
                  updatedAt: 1760000000,
                  authorName: '王＊明',
                  isPublic: true,
                },
                nextStep: null,
              },
            },
            {
              ...mockReservation,
              id: 'hist-cancelled-1012',
              name: 'Cancelled Mentor',
              cancelledBy: 'MENTOR',
            } as Reservation,
          ]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );

      const ratedHeader = screen.getByTestId('header-action-hist-rated-1012');
      expect(within(ratedHeader).getByText('已評價')).toHaveAttribute(
        'role',
        'status'
      );
      expect(
        within(ratedHeader).queryByRole('button', { name: '查看回饋' })
      ).not.toBeInTheDocument();

      const bottom = screen.getByTestId('feedback-toggle-hist-rated-1012');
      const toggle = within(bottom).getByRole('button', { name: '查看回饋' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(toggle).toHaveAttribute('aria-controls');
      expect(screen.queryByText('底部展開的回饋')).toBeNull();

      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('底部展開的回饋')).toBeInTheDocument();
      expect(within(ratedHeader).getByText('已評價')).toBeInTheDocument();

      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('底部展開的回饋')).toBeNull();

      const cancelledBadge = within(
        screen.getByTestId('header-action-hist-cancelled-1012')
      ).getByText(/取消/);
      expect(cancelledBadge).toBeInTheDocument();
      expect(cancelledBadge).toHaveClass('bg-background-status-cancelled');
      expect(within(ratedHeader).getByText('已評價')).toHaveClass(
        'bg-background-status-done'
      );
      expect(
        within(
          screen.getByTestId('feedback-toggle-hist-cancelled-1012')
        ).queryByRole('button')
      ).toBeNull();
    });

    it('keeps 填寫回饋 in the header and leaves the bottom feedbackToggle slot empty for action cards (#1012)', () => {
      render(
        <ReservationList
          items={[
            {
              ...mockReservation,
              id: 'hist-answer-1012',
              feedback: {
                meetingHappened: null,
                rating: null,
                nextStep: 'ANSWER',
              },
            },
          ]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );
      expect(
        within(screen.getByTestId('header-action-hist-answer-1012')).getByRole(
          'button',
          { name: '填寫回饋' }
        )
      ).toBeInTheDocument();
      expect(
        screen.getByTestId('feedback-toggle-hist-answer-1012')
      ).toBeEmptyDOMElement();
    });

    it('shows 已評價 + bottom 查看紀錄 on Mentor history cards with a public rating (#1012)', () => {
      render(
        <ReservationList
          items={[
            {
              ...mockReservation,
              id: 'hist-mentor-1012',
              feedback: {
                meetingHappened: true,
                rating: {
                  rating: 9,
                  content: '導師端評價',
                  createdAt: 1760000000,
                  updatedAt: 1760000000,
                  authorName: '王＊明',
                  isPublic: true,
                },
                nextStep: null,
              },
            },
          ]}
          variant="history"
          sourceRole="mentor"
          myUserId="user-456"
        />
      );
      expect(
        within(screen.getByTestId('header-action-hist-mentor-1012')).getByText(
          '已評價'
        )
      ).toBeInTheDocument();
      expect(
        within(
          screen.getByTestId('feedback-toggle-hist-mentor-1012')
        ).getByRole('button', { name: '查看紀錄' })
      ).toBeInTheDocument();
    });

    it('shows 已結束 (not 已評價) for a mentor attendance-only record and toggles 查看紀錄 at the bottom (#1012)', () => {
      render(
        <ReservationList
          items={[
            {
              ...mockReservation,
              id: 'hist-mentor-record-1012',
              feedback: {
                meetingHappened: true,
                rating: null,
                myMeetingHappened: true,
                nextStep: null,
              },
            },
          ]}
          variant="history"
          sourceRole="mentor"
          myUserId="user-456"
        />
      );
      const status = within(
        screen.getByTestId('header-action-hist-mentor-record-1012')
      ).getByRole('status');
      expect(status).toHaveTextContent('已結束');
      expect(status).not.toHaveTextContent('已評價');

      const toggle = within(
        screen.getByTestId('feedback-toggle-hist-mentor-record-1012')
      ).getByRole('button', { name: '查看紀錄' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(
        screen.queryByTestId('reservation-feedback-mentor-record')
      ).toBeNull();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(
        screen.getByTestId('reservation-feedback-mentor-record')
      ).toBeInTheDocument();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('never renders 編輯 or 刪除 buttons on Mentor history cards even after expanding 查看紀錄 (#731, #735)', () => {
      render(
        <ReservationList
          items={[
            {
              ...mockReservation,
              id: 'hist-mentor-public',
              feedback: {
                meetingHappened: true,
                rating: {
                  rating: 10,
                  content: '學員公開評價',
                  createdAt: 1760000000,
                  updatedAt: 1760000000,
                  authorName: '王＊明',
                  isPublic: true,
                },
                nextStep: null,
              },
            },
          ]}
          variant="history"
          sourceRole="mentor"
          myUserId="user-456"
        />
      );

      fireEvent.click(screen.getByRole('button', { name: '查看紀錄' }));
      expect(screen.getByText('學員評價')).toBeInTheDocument();
      expect(screen.getByTestId('mentor-feedback-meta')).toHaveTextContent(
        '王＊明'
      );
      expect(screen.getByTestId('mentor-feedback-meta')).toHaveTextContent(
        '10 / 10'
      );
      expect(
        screen.queryByRole('button', { name: '編輯' })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /刪除/ })
      ).not.toBeInTheDocument();
    });

    it('highlights target card and auto-expands existing feedback block when highlightedReservationId and autoExpandedReservationId match (#733)', () => {
      const ratedItem = {
        ...mockReservation,
        id: 'hist-deeplink-rated',
        feedback: {
          meetingHappened: true,
          rating: {
            rating: 9,
            content: '深連結自動展開的回饋內容',
            createdAt: 1760000000,
            updatedAt: 1760000000,
            authorName: '王＊明',
            isPublic: true,
          },
          nextStep: null,
        },
      };

      const { container } = render(
        <ReservationList
          items={[ratedItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-456"
          highlightedReservationId="hist-deeplink-rated"
          autoExpandedReservationId="hist-deeplink-rated"
        />
      );

      const wrapper = container.querySelector(
        '[data-reservation-id="hist-deeplink-rated"]'
      );
      expect(wrapper).toHaveAttribute('data-highlighted', 'true');
      expect(screen.getByText('深連結自動展開的回饋內容')).toBeInTheDocument();
    });

    it('re-scrolls and re-expands collapsed feedback block when deepLinkTriggerSeq increments for the same card (#733)', () => {
      const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
      const scrollIntoViewMock = vi.fn();
      HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

      try {
        const ratedItem: Reservation = {
          ...mockReservation,
          id: 'hist-deeplink-repeat',
          feedback: {
            meetingHappened: true,
            rating: {
              rating: 10,
              content: '重複點擊通知自動重展開內容',
              createdAt: 1760000000,
              updatedAt: 1760000000,
              authorName: '王＊明',
              isPublic: true,
            },
            nextStep: null,
          },
        };

        const { rerender } = render(
          <ReservationList
            items={[ratedItem]}
            variant="history"
            sourceRole="mentee"
            myUserId="user-456"
            highlightedReservationId="hist-deeplink-repeat"
            autoExpandedReservationId="hist-deeplink-repeat"
            deepLinkTriggerSeq={1}
          />
        );

        expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
        expect(
          screen.getByText('重複點擊通知自動重展開內容')
        ).toBeInTheDocument();

        // User manually collapses feedback block
        fireEvent.click(screen.getByRole('button', { name: '查看回饋' }));
        expect(
          screen.queryByText('重複點擊通知自動重展開內容')
        ).not.toBeInTheDocument();

        // User clicks the same notification again -> deepLinkTriggerSeq increments
        rerender(
          <ReservationList
            items={[ratedItem]}
            variant="history"
            sourceRole="mentee"
            myUserId="user-456"
            highlightedReservationId="hist-deeplink-repeat"
            autoExpandedReservationId="hist-deeplink-repeat"
            deepLinkTriggerSeq={2}
          />
        );

        expect(scrollIntoViewMock).toHaveBeenCalledTimes(2);
        expect(
          screen.getByText('重複點擊通知自動重展開內容')
        ).toBeInTheDocument();
      } finally {
        HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
      }
    });

    it('auto-opens single-session MeetingFeedbackDialog when deepLinkDialogReservation is provided for Mentee history (#733)', () => {
      const pendingItem = {
        ...mockReservation,
        id: 'hist-deeplink-pending',
        name: 'Emily Chen',
        feedback: {
          meetingHappened: null,
          rating: null,
          nextStep: 'ANSWER' as const,
        },
      };

      render(
        <ReservationList
          items={[pendingItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-456"
          deepLinkDialogReservation={pendingItem}
          highlightedReservationId="hist-deeplink-pending"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('這場會談是否順利進行？')).toBeInTheDocument();
    });

    it('auto-opens single-session MeetingFeedbackDialog on rating step when deepLinkDialogReservation has nextStep === RATE (#733)', () => {
      const pendingRateItem: Reservation = {
        ...mockReservation,
        id: 'hist-deeplink-rate',
        name: 'Emily Chen',
        feedback: {
          meetingHappened: true,
          rating: null,
          nextStep: 'RATE',
        },
      };

      render(
        <ReservationList
          items={[pendingRateItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-456"
          deepLinkDialogReservation={pendingRateItem}
          highlightedReservationId="hist-deeplink-rate"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('步驟 2 / 2 · 交流回饋')).toBeInTheDocument();
      expect(screen.getByText('為本次會議評分')).toBeInTheDocument();
    });

    it('invokes onDeepLinkDialogClose and closes cleanly without already-rated toast after submitting feedback via MenteeDeepLinkFeedbackDialog (#733)', async () => {
      const onDeepLinkDialogClose = vi.fn();
      const pendingItem: Reservation = {
        ...mockReservation,
        id: 'hist-deeplink-submit',
        name: 'Emily Chen',
        senderUserId: 'user-123',
        participantUserId: 'user-456',
        feedback: {
          meetingHappened: null,
          rating: null,
          nextStep: 'ANSWER',
        },
      };

      const ratedItem: Reservation = {
        ...pendingItem,
        feedback: {
          meetingHappened: true,
          rating: {
            rating: 9,
            content: '深連結回饋送出測試',
            createdAt: 1760000100,
            updatedAt: 1760000100,
            authorName: 'T***',
            isPublic: true,
          },
          nextStep: null,
        },
      };

      const { rerender } = render(
        <ReservationList
          items={[pendingItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
          deepLinkDialogReservation={pendingItem}
          onDeepLinkDialogClose={onDeepLinkDialogClose}
          highlightedReservationId="hist-deeplink-submit"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('radio', { name: '有進行' }));
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));

      fireEvent.click(screen.getByRole('radio', { name: '9 分' }));
      fireEvent.change(screen.getByLabelText(/文字回饋/), {
        target: { value: '深連結回饋送出測試' },
      });
      fireEvent.click(screen.getByRole('button', { name: '送出回饋' }));

      await waitFor(() => {
        expect(mockSubmitReservationFeedback).toHaveBeenCalledWith({
          reservation: pendingItem,
          myUserId: 'user-123',
          myRole: 'mentee',
          payload: {
            meeting_happened: true,
            feedback: {
              rating: 9,
              content: '深連結回饋送出測試',
            },
          },
        });
      });

      await waitFor(() => {
        expect(onDeepLinkDialogClose).toHaveBeenCalledTimes(1);
      });

      // Simulate parent clearing deepLinkDialogReservation and refreshing history to rated state
      rerender(
        <ReservationList
          items={[ratedItem]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
          deepLinkDialogReservation={null}
          onDeepLinkDialogClose={onDeepLinkDialogClose}
          highlightedReservationId="hist-deeplink-submit"
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(mockToast).toHaveBeenCalledWith({
        title: '已送出',
        description: 'X-Talent 已收到您的回饋，謝謝您！',
      });
      expect(mockToast).not.toHaveBeenCalledWith(
        expect.objectContaining({
          title: '您已填寫過此場會談回饋',
        })
      );
    });

    it('renders 確認會談 on pending Mentor history cards (showing received public rating immediately), submits Mentor 2-page flow, and auto-opens via deepLinkDialogReservation (#735)', async () => {
      const pendingMentorWithRating: Reservation = {
        ...mockReservation,
        id: 'mentor-pending-735',
        viewerRole: 'MENTOR',
        feedback: {
          meetingHappened: null,
          rating: {
            rating: 9,
            content: '很感謝導師提供清楚的面試建議！',
            createdAt: 1761609600,
            updatedAt: 1761609600,
            authorName: '林＊員',
            isPublic: true,
          },
          nextStep: 'ANSWER',
        },
      };

      const onDeepLinkDialogClose = vi.fn();

      render(
        <ReservationList
          items={[pendingMentorWithRating]}
          variant="history"
          sourceRole="mentor"
          myUserId="user-456"
          deepLinkDialogReservation={pendingMentorWithRating}
          onDeepLinkDialogClose={onDeepLinkDialogClose}
          highlightedReservationId="mentor-pending-735"
        />
      );

      // Public rating is immediately visible on the Mentor card even before Mentor confirms attendance
      expect(
        screen.getByText('很感謝導師提供清楚的面試建議！')
      ).toBeInTheDocument();
      expect(screen.getByTestId('mentor-feedback-meta')).toHaveTextContent(
        '林＊員'
      );

      // Deep link auto-opens Mentor 確認會談 modal
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('feedback-dialog-title')).toHaveTextContent(
        '確認會談'
      );

      // Choose 沒有進行 -> 下一步 -> Step 2 with 5 reasons (without 誰沒有進行會談) + warning box -> 送出
      fireEvent.click(screen.getByRole('radio', { name: '沒有進行' }));
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));

      expect(screen.queryByText(/誰沒有進行會談/)).not.toBeInTheDocument();
      expect(
        screen.getByTestId('mentor-not-happened-warning')
      ).toHaveTextContent(
        '送出後不能修改。這場會談不會計入已完成場次，學員的評價也不會公開。'
      );

      fireEvent.click(screen.getByRole('radio', { name: '對方未出席' }));
      fireEvent.click(screen.getByRole('button', { name: '送出' }));

      await waitFor(() => {
        expect(mockSubmitReservationFeedback).toHaveBeenCalledWith({
          reservation: pendingMentorWithRating,
          myUserId: 'user-456',
          myRole: 'mentor',
          payload: {
            meeting_happened: false,
            not_happened_reason: 'COUNTERPART_ABSENT',
          },
        });
      });

      await waitFor(() => {
        expect(onDeepLinkDialogClose).toHaveBeenCalledTimes(1);
      });
    });

    it('advances host MeetingFeedbackDialog queue on X skip and batch-skips remaining items on Escape close (#906)', async () => {
      const queueItem1: Reservation = {
        ...mockReservation,
        id: 'queue-res-1',
        name: 'Emily Chen',
        viewerRole: 'MENTOR',
        feedback: {
          meetingHappened: null,
          rating: null,
          nextStep: 'ANSWER',
        },
      };
      const queueItem2: Reservation = {
        ...mockReservation,
        id: 'queue-res-2',
        name: 'Alex Wang',
        viewerRole: 'MENTOR',
        feedback: {
          meetingHappened: null,
          rating: null,
          nextStep: 'ANSWER',
        },
      };
      const onSkipFeedbackQueueItem = vi.fn();
      const onFeedbackQueueClose = vi.fn();

      render(
        <ReservationList
          items={[queueItem1, queueItem2]}
          variant="history"
          sourceRole="mentor"
          myUserId="user-456"
          feedbackQueueItems={[queueItem1, queueItem2]}
          onSkipFeedbackQueueItem={onSkipFeedbackQueueItem}
          onFeedbackQueueClose={onFeedbackQueueClose}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('feedback-queue-counter')).toHaveTextContent(
        '第 1／2 場'
      );

      fireEvent.click(screen.getByRole('button', { name: /略過 Emily Chen/ }));
      await waitFor(() => {
        expect(onSkipFeedbackQueueItem).toHaveBeenCalledWith(queueItem1);
      });
      await waitFor(() => {
        expect(screen.getByTestId('feedback-queue-counter')).toHaveTextContent(
          '第 2／2 場'
        );
        expect(screen.getByTestId('feedback-dialog-surface')).toHaveAttribute(
          'data-queue-motion',
          'idle'
        );
      });

      fireEvent.click(
        screen.getByRole('button', { name: /略過 Alex Wang|關閉/ })
      );
      await waitFor(() => {
        expect(onSkipFeedbackQueueItem).toHaveBeenCalledWith(queueItem2);
        expect(onFeedbackQueueClose).toHaveBeenCalledTimes(1);
      });
    });

    it('reads pre-projected profileHref and cancelledByLabel directly off Reservation without re-running resolveReservationViewer (#932)', () => {
      const preProjectedCancelled = buildReservationFixture({
        id: 'proj-hist-cancelled',
        senderUserId: 'user-123',
        participantUserId: 'user-456',
        viewerRole: 'MENTEE',
        myUserId: 'user-123',
        cancelledBy: 'MENTOR',
      });

      vi.mocked(resolveReservationViewer).mockClear();

      render(
        <ReservationList
          items={[preProjectedCancelled]}
          variant="history"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );

      expect(resolveReservationViewer).not.toHaveBeenCalled();
      expect(
        screen.getByTestId('reservation-card-proj-hist-cancelled')
      ).toHaveAttribute('data-profile-href', '/profile/user-456');
      expect(screen.getByText('已由導師取消')).toBeInTheDocument();
    });

    it('re-runs resolveReservationViewer when fixture has viewerRole without myUserId or stale profileHref from another viewer (#932)', () => {
      const fixtureWithoutMyUserId = buildReservationFixture({
        id: 'fixture-without-my-user-id',
        senderUserId: 'user-123',
        participantUserId: 'user-456',
        viewerRole: 'MENTEE',
      });

      vi.mocked(resolveReservationViewer).mockClear();

      const { rerender } = render(
        <ReservationList
          items={[fixtureWithoutMyUserId]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );

      expect(resolveReservationViewer).toHaveBeenCalledTimes(1);
      expect(
        screen.getByTestId('reservation-card-fixture-without-my-user-id')
      ).toHaveAttribute('data-profile-href', '/profile/user-456');

      const preProjectedFor10 = buildReservationFixture({
        id: 'projected-for-10',
        senderUserId: '10',
        participantUserId: '20',
        viewerRole: 'MENTEE',
        myUserId: '10',
      });
      expect(preProjectedFor10.profileHref).toBe('/profile/20');

      vi.mocked(resolveReservationViewer).mockClear();

      rerender(
        <ReservationList
          items={[preProjectedFor10]}
          variant="upcoming"
          sourceRole="mentor"
          myUserId="user-admin"
        />
      );

      expect(resolveReservationViewer).toHaveBeenCalledTimes(1);
      expect(
        screen.getByTestId('reservation-card-projected-for-10')
      ).toHaveAttribute('data-profile-href', '/profile/10');
    });
  });

  describe('click analytics (X-Tracker #1031)', () => {
    it('labels the mentee empty-state CTA with its destination', () => {
      render(
        <ReservationList
          items={[]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('link', { name: '前往尋找導師' })
        )
      ).toEqual({
        buttonId: 'reservation_empty_find_mentors',
        location: 'reservation_empty_state',
        destination: '/mentor-pool',
        feature: 'reservation',
      });
    });

    it('labels the mentor empty-state CTA without sending its own profile URL', () => {
      render(
        <ReservationList
          items={[]}
          variant="pending-mentor"
          sourceRole="mentor"
          myUserId="mentor-789"
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('link', { name: '管理可預約時段' })
        )
      ).toEqual({
        buttonId: 'reservation_empty_manage_slots',
        location: 'reservation_empty_state',
        feature: 'reservation',
      });
    });

    it('labels load-more (also when it turns into 重試) at the list location', () => {
      render(
        <ReservationList
          items={[mockReservation]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
          hasMore
          onLoadMore={vi.fn()}
          loadMoreError
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '重試' })
        )
      ).toEqual({
        buttonId: 'reservation_load_more',
        location: 'reservation_list',
        feature: 'reservation',
      });
    });

    it('sends no load-more click while the next page is loading', () => {
      render(
        <ReservationList
          items={[mockReservation]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
          hasMore
          onLoadMore={vi.fn()}
          isLoadingMore
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '載入中...' })
        )
      ).toBeNull();
    });

    it('passes the viewer role to the cancel dialog so its clicks carry source_role', () => {
      render(
        <ReservationList
          items={[mockReservation]}
          variant="upcoming"
          sourceRole="mentee"
          myUserId="user-123"
        />
      );
      expect(screen.getByTestId('cancel-btn')).toHaveAttribute(
        'data-source-role',
        'mentee'
      );
    });
  });
});
