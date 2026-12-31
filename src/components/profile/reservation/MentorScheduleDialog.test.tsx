import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getAnalyticsClickPayloadFromElement,
  trackButtonClick,
  trackEvent,
} from '@/lib/analytics';
import {
  BookingCalendarReader,
  MentorScheduleEditor,
  ParsedMentorTimeslot,
  projectEditorOccurrences,
} from '@/lib/profile/bookingAvailability';
import { mockRouter } from '@/test/mocks/navigation';
import { mockToast } from '@/test/mocks/useToast';

import MentorScheduleDialog from './MentorScheduleDialog';

vi.mock('next-auth/react', async () => {
  const { nextAuthMockFactory } = await import('@/test/mocks/nextAuth');
  return nextAuthMockFactory();
});

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

vi.mock('@/components/ui/use-toast', async () => {
  const { useToastMockFactory } = await import('@/test/mocks/useToast');
  return useToastMockFactory();
});

// Keep the real click-payload parser (#1036 tests read the declarative
// attributes through it); only the senders are mocked.
vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackEvent: vi.fn(),
  trackButtonClick: vi.fn(),
  upgradeClaritySession: vi.fn(),
}));

const mockDraftForSelectedDate: ParsedMentorTimeslot[] = [
  // 1. Regular ALLOW slot (can edit/delete)
  fromPartial({
    id: 1,
    occurrenceId: 'occ-1',
    occurrenceUnix: 1785000000,
    start: new Date('2026-07-26T10:00:00'),
    end: new Date('2026-07-26T10:30:00'),
    durationMinutes: 30,
    type: 'ALLOW',
  }),
  // 2. ALLOW slot with BOOKED reservation (triggers BOOKED prompt)
  fromPartial({
    id: 2,
    occurrenceId: 'occ-2',
    occurrenceUnix: 1785010000,
    start: new Date('2026-07-26T11:00:00'),
    end: new Date('2026-07-26T11:30:00'),
    durationMinutes: 30,
    type: 'ALLOW',
  }),
  // Backend-synthesized read-only placeholder (id < 0) — not a real
  // mentor_availability row, per X-Talent-Backend PR #44.
  fromPartial({
    id: -22,
    occurrenceId: 'occ--22',
    occurrenceUnix: 1785010000,
    start: new Date('2026-07-26T11:00:00'),
    end: new Date('2026-07-26T11:30:00'),
    durationMinutes: 30,
    type: 'BOOKED',
  }),
  // 3. ALLOW slot with PENDING reservation (triggers PENDING prompt)
  fromPartial({
    id: 3,
    occurrenceId: 'occ-3',
    occurrenceUnix: 1785020000,
    start: new Date('2026-07-26T12:00:00'),
    end: new Date('2026-07-26T12:30:00'),
    durationMinutes: 30,
    type: 'ALLOW',
  }),
  // Backend-synthesized read-only placeholder (id < 0) — not a real
  // mentor_availability row, per X-Talent-Backend PR #44.
  fromPartial({
    id: -33,
    occurrenceId: 'occ--33',
    occurrenceUnix: 1785020000,
    start: new Date('2026-07-26T12:00:00'),
    end: new Date('2026-07-26T12:30:00'),
    durationMinutes: 30,
    type: 'PENDING',
  }),
];

// Calendar navigation (selectedDate/allowedDates/monthLoaded/hasError/reload)
// lives on the reader, shared with the mentee/visitor view - not re-declared
// on the editor. See BookingCalendarReader / MentorScheduleEditor.
const mockReader: BookingCalendarReader = {
  selectedDate: '2026-07-26',
  setSelectedDate: vi.fn(),
  allowedDates: ['2026-07-26'],
  slotsSnapshot: { slots: [], monthLoaded: true, reservationsLoaded: true },
  getDayBookingStatus: vi.fn().mockReturnValue(null),
  isFetching: false,
  reload: vi.fn().mockResolvedValue(undefined),
  hasError: false,
};

const fixedNowSec = Math.floor(
  new Date('2026-07-26T08:00:00').getTime() / 1000
);

function createMockSchedule(
  overrides: Partial<MentorScheduleEditor> = {}
): MentorScheduleEditor {
  const draft = overrides.draftForSelectedDate ?? mockDraftForSelectedDate;
  const reservations = overrides.reservations ?? [];
  const projected = projectEditorOccurrences(draft, reservations, fixedNowSec);
  return {
    draftForSelectedDate: draft,
    slotsWithMeta: projected.slotsWithMeta,
    futureSlots: projected.futureSlots,
    isSaving: false,
    addSlotForSelectedDate: vi
      .fn()
      .mockReturnValue({ success: true, added: 1 }),
    updateDraftSlot: vi.fn().mockReturnValue({ success: true }),
    deleteDraftSlot: vi.fn(),
    confirmChanges: vi
      .fn()
      .mockResolvedValue({ ok: true, committedMonthKeys: ['2026-07'] }),
    resetChanges: vi.fn(),
    reservations,
    ...overrides,
  };
}

const mockSchedule: MentorScheduleEditor = createMockSchedule();

describe('MentorScheduleDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-26T08:00:00'));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('renders slots correctly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    expect(screen.getByText('10:00 – 10:30')).toBeInTheDocument();
    expect(screen.getByText('11:00 – 11:30')).toBeInTheDocument();
    expect(screen.getByText('12:00 – 12:30')).toBeInTheDocument();
  });

  it('opens EditSlotModal on clicking ALLOW slot and submits correctly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    expect(firstSlot).toBeInTheDocument();

    fireEvent.click(firstSlot!);
    expect(screen.getByText('編輯時段')).toBeInTheDocument();

    const editSubmitBtn = screen.getByRole('button', { name: '完成' });
    fireEvent.click(editSubmitBtn);
    expect(mockSchedule.updateDraftSlot).toHaveBeenCalledWith(1, 1785000000, {
      startTime: '10:00',
      durationMinutes: 30,
    });
    expect(screen.queryByText('編輯時段')).not.toBeInTheDocument();
  });

  describe('keyboard on a slot row and its delete X (X-Tracker #1044)', () => {
    function renderRow(label: string) {
      const schedule = createMockSchedule();
      render(
        <MentorScheduleDialog
          open={true}
          onOpenChange={vi.fn()}
          reader={mockReader}
          schedule={schedule}
        />
      );
      const row = screen
        .getByText(label)
        .closest<HTMLElement>('[role="button"]')!;
      return { schedule, row, deleteButton: within(row).getByRole('button') };
    }

    // Browsers turn Enter / Space on a native button into a click unless the
    // keydown (or, for Space, keyup) was cancelled; jsdom does not.
    function pressKey(target: HTMLElement, key: string) {
      const notCancelled = fireEvent.keyDown(target, { key });
      if (notCancelled && target instanceof HTMLButtonElement) {
        fireEvent.click(target);
      }
    }

    it.each(['Enter', ' '])(
      'deletes the slot instead of opening the editor when %j is pressed on the X',
      (key) => {
        const { schedule, deleteButton } = renderRow('10:00 – 10:30');

        pressKey(deleteButton, key);

        expect(schedule.deleteDraftSlot).toHaveBeenCalledTimes(1);
        expect(schedule.deleteDraftSlot).toHaveBeenCalledWith(1, 1785000000);
        expect(screen.queryByText('編輯時段')).not.toBeInTheDocument();
      }
    );

    it.each(['Enter', ' '])(
      'shows the booked prompt when %j is pressed on the X of a booked slot',
      (key) => {
        const { schedule, deleteButton } = renderRow('11:00 – 11:30');

        pressKey(deleteButton, key);

        expect(screen.getByText('此時段已有預約')).toBeInTheDocument();
        expect(schedule.deleteDraftSlot).not.toHaveBeenCalled();
      }
    );

    it.each(['Enter', ' '])(
      'still opens the editor when %j is pressed on the row itself',
      (key) => {
        const { schedule, row } = renderRow('10:00 – 10:30');

        pressKey(row, key);

        expect(screen.getByText('編輯時段')).toBeInTheDocument();
        expect(schedule.deleteDraftSlot).not.toHaveBeenCalled();
      }
    );
  });

  it('opens BOOKED prompt correctly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const bookedSlot = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    fireEvent.click(bookedSlot!);
    expect(screen.getByText('此時段已有預約')).toBeInTheDocument();
    expect(screen.getByText(/此時段已有 mentee 預約成功/)).toBeInTheDocument();

    const promptCancelBtn = screen.getByRole('button', { name: '取消' });
    fireEvent.click(promptCancelBtn);
    expect(screen.queryByText('此時段已有預約')).not.toBeInTheDocument();
  });

  it('opens PENDING prompt correctly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const pendingSlot = screen
      .getByText('12:00 – 12:30')
      .closest('[role="button"]');
    fireEvent.click(pendingSlot!);
    expect(screen.getByText('此時段有未處理的預約申請')).toBeInTheDocument();

    const pendingCancelBtn = within(
      screen.getByRole('dialog', { name: '此時段有未處理的預約申請' })
    ).getByRole('button', { name: '取消' });
    fireEvent.click(pendingCancelBtn);
    expect(
      screen.queryByText('此時段有未處理的預約申請')
    ).not.toBeInTheDocument();
  });

  it('opens AddSlotModal and submits correctly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const plusIcon = document.querySelector('.lucide-plus');
    const addButton = plusIcon?.closest('button');
    expect(addButton).toBeInTheDocument();

    fireEvent.click(addButton!);
    expect(screen.getByText('新增可預約時段')).toBeInTheDocument();

    const addSubmitBtn = screen.getByRole('button', { name: '建立' });
    fireEvent.click(addSubmitBtn);
    expect(mockSchedule.addSlotForSelectedDate).toHaveBeenCalledWith({
      startTime: '12:30',
      durationMinutes: 30,
      weeklyWithinMonth: false,
    });
    expect(screen.queryByText('新增可預約時段')).not.toBeInTheDocument();
  });

  it('calls deleteDraftSlot on ALLOW slot delete click', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const firstSlotContainer = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    const deleteIcon = firstSlotContainer!.querySelector('.lucide-x');
    fireEvent.click(deleteIcon!.closest('button')!);
    expect(mockSchedule.deleteDraftSlot).toHaveBeenCalledWith(1, 1785000000);
  });

  it('intercepts delete click on BOOKED slot to open prompt', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );
    const bookedSlotContainer = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    const bookedDeleteIcon = bookedSlotContainer!.querySelector('.lucide-x');
    fireEvent.click(bookedDeleteIcon!.closest('button')!);
    expect(mockSchedule.deleteDraftSlot).not.toHaveBeenCalled();
    expect(screen.getByText('此時段已有預約')).toBeInTheDocument();
  });

  it('handles keyboard interaction (Enter / Space) properly', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );

    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    expect(firstSlot).toBeInTheDocument();

    // Trigger Enter key down
    fireEvent.keyDown(firstSlot!, { key: 'Enter' });
    expect(screen.getByText('編輯時段')).toBeInTheDocument();
  });

  it('retains last prompt type and last editing slot details during transitions', async () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );

    // 1. Open prompt dialog for BOOKED slot
    const bookedSlot = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    fireEvent.click(bookedSlot!);

    const promptDialog = screen.getByRole('dialog', { name: '此時段已有預約' });
    expect(promptDialog).toBeInTheDocument();

    // Trigger transition: Close prompt dialog
    const promptCancelBtn = within(promptDialog).getByRole('button', {
      name: '取消',
    });
    fireEvent.click(promptCancelBtn);

    // Even though activeDialog is now null (closed), the text inside the prompt DialogContent
    // should remain cached with the values of 'BOOKED' during transition and not flash to 'PENDING'
    expect(
      screen.queryByText('此時段有未處理的預約申請')
    ).not.toBeInTheDocument();

    // 2. Open EditSlotModal
    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    fireEvent.click(firstSlot!);

    const editDialog = screen.getByRole('dialog', { name: '編輯時段' });
    expect(editDialog).toBeInTheDocument();

    // Close EditSlotModal
    const editCancelBtn = within(editDialog).getByRole('button', {
      name: '取消',
    });
    fireEvent.click(editCancelBtn);

    // Even though activeDialog has been set to null, the EditSlotModal form should still hold the values of
    // the last slot, ensuring that the fields don't empty out or flicker during the fade-out exit animation.
    expect(screen.queryByText('新增可預約時段')).not.toBeInTheDocument();
  });

  it('shows precise destruct warning toast when updateDraftSlot returns TARGET_MONTH_NOT_LOADED reason', () => {
    const mockUpdateDraftSlotWithError = vi.fn().mockImplementation(() => {
      return { success: false, reason: 'TARGET_MONTH_NOT_LOADED' };
    });

    const mockScheduleWithError: MentorScheduleEditor = {
      ...mockSchedule,
      updateDraftSlot: mockUpdateDraftSlotWithError,
    };

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockScheduleWithError}
      />
    );

    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    fireEvent.click(firstSlot!);
    expect(screen.getByText('編輯時段')).toBeInTheDocument();

    const editSubmitBtn = screen.getByRole('button', { name: '完成' });
    fireEvent.click(editSubmitBtn);

    expect(mockUpdateDraftSlotWithError).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '目標月份排程尚未載入，請先在行事曆中切換至目標月份。',
    });
  });

  it('shows precise generic error toast when updateDraftSlot returns success: false without a specific reason', () => {
    const mockUpdateDraftSlotWithError = vi.fn().mockImplementation(() => {
      return { success: false }; // returns success: false without reason
    });

    const mockScheduleWithError: MentorScheduleEditor = {
      ...mockSchedule,
      updateDraftSlot: mockUpdateDraftSlotWithError,
    };

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockScheduleWithError}
      />
    );

    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    fireEvent.click(firstSlot!);
    expect(screen.getByText('編輯時段')).toBeInTheDocument();

    const editSubmitBtn = screen.getByRole('button', { name: '完成' });
    fireEvent.click(editSubmitBtn);

    expect(mockUpdateDraftSlotWithError).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '更新時段失敗，發生未知的錯誤，請稍後再試。',
    });
  });

  it('shows precise destruct warning toast when updateDraftSlot returns READ_ONLY reason', () => {
    const mockUpdateDraftSlotWithError = vi.fn().mockImplementation(() => {
      return { success: false, reason: 'READ_ONLY' };
    });

    const mockScheduleWithError: MentorScheduleEditor = {
      ...mockSchedule,
      updateDraftSlot: mockUpdateDraftSlotWithError,
    };

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockScheduleWithError}
      />
    );

    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    fireEvent.click(firstSlot!);
    expect(screen.getByText('編輯時段')).toBeInTheDocument();

    const editSubmitBtn = screen.getByRole('button', { name: '完成' });
    fireEvent.click(editSubmitBtn);

    expect(mockUpdateDraftSlotWithError).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '此時段已被預約引用，無法編輯，請改為新增新時段',
    });
  });

  it('populates the matched mentee name and does not leak it into an unrelated prompt after closing', () => {
    const bookedSlot = mockDraftForSelectedDate[1]!; // id: 2, ALLOW slot at 11:00-11:30 backing the BOOKED placeholder
    const mockScheduleWithReservation = createMockSchedule({
      reservations: [
        {
          id: 'res-1',
          name: 'Alice',
          scheduleId: bookedSlot.id,
          dtstart: Math.floor(bookedSlot.start.getTime() / 1000),
          dtend: Math.floor(bookedSlot.end.getTime() / 1000),
          messages: [],
          roleLine: '',
          date: '',
          time: '',
          senderUserId: 'mentee-1',
          participantUserId: 'mentor-1',
          version: 0,
        },
      ],
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockScheduleWithReservation}
      />
    );

    // 1. Open the BOOKED prompt for the slot with a matched reservation.
    const bookedSlotEl = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    fireEvent.click(bookedSlotEl!);
    const bookedDialog = screen.getByRole('dialog', {
      name: '學員 Alice 已預約此時段',
    });
    expect(
      within(bookedDialog).getByText(/學員 Alice 已預約成功/)
    ).toBeInTheDocument();

    // 2. Close it via the cancel button (activeDialog -> null, which is when
    // lastPromptSlot takes over as the fallback for promptSlot).
    fireEvent.click(within(bookedDialog).getByRole('button', { name: '取消' }));
    expect(
      screen.queryByText('學員 Alice 已預約此時段')
    ).not.toBeInTheDocument();

    // 3. Open the PENDING prompt for an unrelated slot with no matched
    // reservation. If lastPromptSlot from step 1 leaked into this prompt's
    // matchedReservation lookup instead of being replaced by showPrompt,
    // Alice's name would incorrectly bleed into this unrelated dialog.
    const pendingSlotEl = screen
      .getByText('12:00 – 12:30')
      .closest('[role="button"]');
    fireEvent.click(pendingSlotEl!);
    expect(screen.getByText('此時段有未處理的預約申請')).toBeInTheDocument();
    expect(screen.queryByText(/Alice/)).not.toBeInTheDocument();
  });

  it('does not treat a positive-id BOOKED/PENDING row as a read-only blocker (only id < 0 counts)', () => {
    const mockScheduleWithPositiveId = createMockSchedule({
      draftForSelectedDate: mockDraftForSelectedDate.map((s) =>
        s.type === 'BOOKED' ? { ...s, id: Math.abs(s.id) } : s
      ),
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={mockScheduleWithPositiveId}
      />
    );

    const bookedSlot = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    fireEvent.click(bookedSlot!);
    // A positive-id BOOKED row is no longer recognized as a placeholder, so
    // the click falls through to the normal edit flow instead of the prompt.
    expect(screen.queryByText('此時段已有預約')).not.toBeInTheDocument();
    expect(screen.getByText('編輯時段')).toBeInTheDocument();
  });

  it('hides the slot list, hides the save button, and changes cancel button text to 關閉 when schedule has an error', () => {
    const mockReaderWithError: BookingCalendarReader = {
      ...mockReader,
      hasError: true,
    };
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReaderWithError}
        schedule={mockSchedule}
      />
    );
    expect(screen.queryByText('可預約時段')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '儲存' })
    ).not.toBeInTheDocument();

    const closeButton = screen
      .getAllByRole('button', { name: '關閉' })
      .find((el) => !el.classList.contains('absolute'));
    expect(closeButton).toBeInTheDocument();
  });

  it('navigates to /reservation/mentor and closes dialogs when clicking 前往預約管理 in ReservationBlockPromptDialog', () => {
    const mockOnOpenChange = vi.fn();
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={mockOnOpenChange}
        reader={mockReader}
        schedule={mockSchedule}
      />
    );

    const bookedSlotEl = screen
      .getByText('11:00 – 11:30')
      .closest('[role="button"]');
    fireEvent.click(bookedSlotEl!);

    const promptDialog = screen.getByRole('dialog', { name: '此時段已有預約' });
    fireEvent.click(
      within(promptDialog).getByRole('button', { name: '前往預約管理' })
    );

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    expect(mockRouter.push).toHaveBeenCalledWith('/reservation/mentor');
  });

  it('previews remaining weekday occurrences in AddSlotModal and formats selected calendar dates via toDateKey', () => {
    const setSelectedDate = vi.fn();
    const readerEarlyMonth: BookingCalendarReader = {
      ...mockReader,
      year: 2026,
      month: 7,
      selectedDate: '2026-07-17',
      setSelectedDate,
    };
    const addSlotSpy = vi.fn().mockReturnValue({ success: true, added: 3 });
    const scheduleForAdd = createMockSchedule({
      draftForSelectedDate: [],
      addSlotForSelectedDate: addSlotSpy,
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={readerEarlyMonth}
        schedule={scheduleForAdd}
      />
    );

    fireEvent.click(screen.getByTestId('day-2026-07-28'));
    expect(setSelectedDate).toHaveBeenCalledWith('2026-07-28');

    const plusIcon = document.querySelector('.lucide-plus');
    fireEvent.click(plusIcon!.closest('button')!);

    const addDialog = screen.getByRole('dialog', { name: '新增可預約時段' });
    fireEvent.click(within(addDialog).getByRole('checkbox'));
    expect(
      within(addDialog).getByText('將建立 3 個時段:7/17、7/24、7/31')
    ).toBeInTheDocument();

    fireEvent.click(within(addDialog).getByRole('button', { name: '建立' }));
    expect(addSlotSpy).toHaveBeenCalledWith({
      startTime: '09:00',
      durationMinutes: 30,
      weeklyWithinMonth: true,
    });
  });

  it('recovers from unexpected confirmChanges rejection by resetting saving state and showing failure toast', async () => {
    const mockOnOpenChange = vi.fn();
    const rejectingConfirm = vi
      .fn()
      .mockRejectedValue(new Error('unexpected network crash'));
    const scheduleWithRejection = createMockSchedule({
      confirmChanges: rejectingConfirm,
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={mockOnOpenChange}
        reader={mockReader}
        schedule={scheduleWithRejection}
      />
    );

    const saveButton = screen.getByRole('button', { name: '儲存' });
    await act(async () => {
      fireEvent.click(saveButton);
    });

    expect(rejectingConfirm).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '儲存失敗,請稍後再試',
    });
    const { upgradeClaritySession } = await import('@/lib/analytics');
    expect(upgradeClaritySession).toHaveBeenCalledWith('schedule_save_failed');
    expect(mockOnOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '儲存' })).not.toBeDisabled();
  });

  it('resets unsaved duration edits in EditSlotModal when cancelled and re-opened on the same slot', () => {
    const updateSpy = vi.fn().mockReturnValue({ success: true });
    const scheduleForEdit = createMockSchedule({
      updateDraftSlot: updateSpy,
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={scheduleForEdit}
      />
    );

    const firstSlot = screen
      .getByText('10:00 – 10:30')
      .closest('[role="button"]');
    fireEvent.click(firstSlot!);

    const editDialog = screen.getByRole('dialog', { name: '編輯時段' });
    fireEvent.click(within(editDialog).getByRole('button', { name: '60 分' }));
    fireEvent.click(within(editDialog).getByRole('button', { name: '取消' }));

    // Re-open the exact same slot and submit immediately: duration must reset back to 30m
    fireEvent.click(firstSlot!);
    const reopenedDialog = screen.getByRole('dialog', { name: '編輯時段' });
    fireEvent.click(
      within(reopenedDialog).getByRole('button', { name: '完成' })
    );

    expect(updateSpy).toHaveBeenCalledWith(1, 1785000000, {
      startTime: '10:00',
      durationMinutes: 30,
    });
  });

  it('tracks reservation_schedule_saved with available slot_count (excluding past and booked) only on save success', async () => {
    const mockOnOpenChange = vi.fn();
    const okSchedule = createMockSchedule({
      confirmChanges: vi
        .fn()
        .mockResolvedValue({ ok: true, committedMonthKeys: ['2026-07'] }),
    });
    const expectedAvailableCount = okSchedule.slotsWithMeta.filter(
      (item) => !item.isPast && !item.reservationBlock
    ).length;

    const { unmount } = render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={mockOnOpenChange}
        reader={mockReader}
        schedule={okSchedule}
      />
    );

    vi.mocked(trackEvent).mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    });

    expect(trackEvent).toHaveBeenCalledWith({
      name: 'reservation_schedule_saved',
      feature: 'reservation',
      metadata: { slot_count: expectedAvailableCount },
    });
    unmount();

    vi.mocked(trackEvent).mockClear();
    const { upgradeClaritySession } = await import('@/lib/analytics');
    vi.mocked(upgradeClaritySession).mockClear();
    const conflictSchedule = createMockSchedule({
      confirmChanges: vi.fn().mockResolvedValue({
        ok: false,
        reason: 'conflict',
        message: 'Conflict',
        failedMonthKey: '2026-07',
        committedMonthKeys: [],
      }),
    });
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={conflictSchedule}
      />
    );
    vi.mocked(trackEvent).mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    });
    expect(trackEvent).not.toHaveBeenCalled();
    expect(upgradeClaritySession).toHaveBeenCalledWith('schedule_save_failed');
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '此時段與既有預約衝突,請新增新時段後再試',
    });
  });

  it('surfaces OVERLAP toast when addSlotForSelectedDate rejects atomically and surfaces partial multi-month sync toast on confirmChanges failure', async () => {
    const addOverlapSchedule = createMockSchedule({
      addSlotForSelectedDate: vi.fn().mockReturnValue({
        success: false,
        reason: 'OVERLAP',
      }),
      confirmChanges: vi.fn().mockResolvedValue({
        ok: false,
        reason: 'conflict',
        message: 'Conflict in August',
        failedMonthKey: '2026-08',
        committedMonthKeys: ['2026-07'],
      }),
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={mockReader}
        schedule={addOverlapSchedule}
      />
    );

    const plusIcon = document.querySelector('.lucide-plus');
    fireEvent.click(plusIcon!.closest('button')!);

    const addDialog = screen.getByRole('dialog', { name: '新增可預約時段' });
    fireEvent.click(within(addDialog).getByRole('button', { name: '建立' }));

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description: '此時段與其他時段重疊',
    });

    mockToast.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      description:
        '已儲存 7 月，但 8 月此時段與既有預約衝突,請新增新時段後再試',
    });
  });

  it('calls resetChanges before onOpenChange(false) when dismissed via Escape, header X button, backdrop pointerDown, or footer 取消 button (#975)', () => {
    const callOrder: string[] = [];
    const resetSpy = vi.fn(() => {
      callOrder.push('resetChanges');
    });
    const onOpenChangeSpy = vi.fn((nextOpen: boolean) => {
      callOrder.push(`onOpenChange:${String(nextOpen)}`);
    });
    const scheduleForDismiss = createMockSchedule({
      resetChanges: resetSpy,
    });

    const { unmount } = render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={onOpenChangeSpy}
        reader={mockReader}
        schedule={scheduleForDismiss}
      />
    );
    act(() => {
      vi.runAllTimers();
    });

    // 1. Escape key dismissal
    const dialog = screen.getByRole('dialog', { name: '設定可預約時段' });
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(callOrder).toEqual(['resetChanges', 'onOpenChange:false']);

    // 2. Header X close button dismissal
    callOrder.length = 0;
    fireEvent.click(screen.getByRole('button', { name: '關閉' }));
    expect(callOrder).toEqual(['resetChanges', 'onOpenChange:false']);

    // 3. Backdrop outside pointerDown + click dismissal (Radix Dialog defers button=0 pointerDownOutside until click)
    callOrder.length = 0;
    const overlay = document.body.querySelector('.fixed.inset-0');
    expect(overlay).not.toBeNull();
    fireEvent.pointerDown(overlay!, { button: 0, ctrlKey: false });
    fireEvent.click(overlay!);
    expect(callOrder).toEqual(['resetChanges', 'onOpenChange:false']);

    // 4. Footer 取消 button dismissal
    callOrder.length = 0;
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(callOrder).toEqual(['resetChanges', 'onOpenChange:false']);

    unmount();
  });

  it('closes without calling resetChanges after a successful Save (#975)', async () => {
    const resetSpy = vi.fn();
    const onOpenChangeSpy = vi.fn();
    const confirmSpy = vi
      .fn()
      .mockResolvedValue({ ok: true, committedMonthKeys: ['2026-07'] });
    const scheduleForSave = createMockSchedule({
      confirmChanges: confirmSpy,
      resetChanges: resetSpy,
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={onOpenChangeSpy}
        reader={mockReader}
        schedule={scheduleForSave}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '儲存' }));
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(onOpenChangeSpy).toHaveBeenCalledTimes(1);
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
    expect(resetSpy).not.toHaveBeenCalled();
  });

  it('keeps 儲存 plainly disabled (not busy) while the month is still loading (#1010)', () => {
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={{
          ...mockReader,
          slotsSnapshot: { ...mockReader.slotsSnapshot, monthLoaded: false },
        }}
        schedule={createMockSchedule()}
      />
    );
    act(() => {
      vi.runAllTimers();
    });

    const saveBtn = screen.getByRole('button', { name: '儲存' });
    expect(saveBtn).toBeDisabled();
    expect(saveBtn).not.toHaveAttribute('aria-busy');
  });

  it('reflects schedule.isSaving and blocks Escape, header X, backdrop, and 取消 dismissal while isSaving === true (#975)', () => {
    const resetSpy = vi.fn();
    const onOpenChangeSpy = vi.fn();
    const savingSchedule = createMockSchedule({
      isSaving: true,
      resetChanges: resetSpy,
    });

    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={onOpenChangeSpy}
        reader={mockReader}
        schedule={savingSchedule}
      />
    );
    act(() => {
      vi.runAllTimers();
    });

    const saveBtn = screen.getByRole('button', { name: '儲存中...' });
    const cancelBtn = screen.getByRole('button', { name: '取消' });
    const headerCloseBtn = screen.getByRole('button', { name: '關閉' });

    expect(saveBtn).toBeDisabled();
    // Busy (#1010): the shared primary keeps its normal fill while saving.
    expect(saveBtn).toHaveAttribute('aria-busy', 'true');
    expect(saveBtn).toHaveClass('aria-busy:disabled:bg-action-primary');
    expect(cancelBtn).toBeDisabled();
    expect(cancelBtn).not.toHaveAttribute('aria-busy');

    // Attempt Escape
    const dialog = screen.getByRole('dialog', { name: '設定可預約時段' });
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });

    // Attempt header X click
    fireEvent.click(headerCloseBtn);

    // Attempt Cancel click
    fireEvent.click(cancelBtn);

    // Attempt backdrop click
    const overlay = document.body.querySelector('.fixed.inset-0');
    fireEvent.pointerDown(overlay!, { button: 0, ctrlKey: false });
    fireEvent.click(overlay!);

    expect(resetSpy).not.toHaveBeenCalled();
    expect(onOpenChangeSpy).not.toHaveBeenCalled();
  });
});

/**
 * X-Tracker #1036: mentor schedule clicks. Click counts only; whether the
 * schedule really saved stays on reservation_schedule_saved / the DB (#950).
 */
describe('MentorScheduleDialog GA clicks (X-Tracker #1036)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-26T08:00:00'));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  const renderDialog = (
    schedule: MentorScheduleEditor = createMockSchedule(),
    reader: BookingCalendarReader = mockReader
  ) =>
    render(
      <MentorScheduleDialog
        open={true}
        onOpenChange={vi.fn()}
        reader={reader}
        schedule={schedule}
      />
    );

  const slotRow = (label: string) =>
    screen.getByText(label).closest('[role="button"]') as HTMLElement;

  const payloadOf = (el: Element) => getAnalyticsClickPayloadFromElement(el);

  // Found by its icon, so a tracking attribute on the wrong element fails.
  const plusButton = () =>
    document.querySelector('.lucide-plus')!.closest('button') as HTMLElement;

  const editOpenCall = {
    buttonId: 'mentor_schedule_slot_edit_open',
    feature: 'reservation',
    location: 'mentor_schedule_dialog',
  };

  it('slot row click sends mentor_schedule_slot_edit_open exactly once', () => {
    renderDialog();
    fireEvent.click(slotRow('10:00 – 10:30'));
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(trackButtonClick).toHaveBeenCalledWith(editOpenCall);
    // The row is tracked in code only, so the document listener cannot
    // count it a second time.
    expect(payloadOf(slotRow('10:00 – 10:30'))).toBeNull();
  });

  it.each(['Enter', ' '])(
    'slot row keyboard %j sends mentor_schedule_slot_edit_open once',
    (key) => {
      renderDialog();
      fireEvent.keyDown(slotRow('10:00 – 10:30'), { key });
      expect(trackButtonClick).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledWith(editOpenCall);
    }
  );

  it('slot row with a reservation (prompt instead of edit) still counts as the row click', () => {
    renderDialog();
    fireEvent.click(slotRow('11:00 – 11:30'));
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(trackButtonClick).toHaveBeenCalledWith(editOpenCall);
  });

  it('slot row sends nothing while saving', () => {
    renderDialog(createMockSchedule({ isSaving: true }));
    fireEvent.click(slotRow('10:00 – 10:30'));
    fireEvent.keyDown(slotRow('10:00 – 10:30'), { key: 'Enter' });
    expect(trackButtonClick).not.toHaveBeenCalled();
  });

  it('a slot row tracking failure does not block opening the editor', () => {
    vi.mocked(trackButtonClick).mockImplementationOnce(() => {
      throw new Error('ga down');
    });
    renderDialog();
    fireEvent.click(slotRow('10:00 – 10:30'));
    // Proves the throwing path really ran.
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText('編輯時段')).toBeInTheDocument();
  });

  it('delete (X) sends mentor_schedule_slot_delete, and nothing while saving', () => {
    const { unmount } = renderDialog();
    const del = within(slotRow('10:00 – 10:30')).getByRole('button');
    expect(payloadOf(del)).toEqual({
      buttonId: 'mentor_schedule_slot_delete',
      feature: 'reservation',
      location: 'mentor_schedule_dialog',
    });
    // Clicking X must not also fire the row's code-tracked edit_open.
    fireEvent.click(del);
    expect(trackButtonClick).not.toHaveBeenCalled();
    unmount();

    renderDialog(createMockSchedule({ isSaving: true }));
    expect(
      payloadOf(within(slotRow('10:00 – 10:30')).getByRole('button'))
    ).toBeNull();
  });

  it('X on a slot with a reservation still sends mentor_schedule_slot_delete', () => {
    renderDialog();
    const del = within(slotRow('11:00 – 11:30')).getByRole('button');
    expect(payloadOf(del)).toEqual({
      buttonId: 'mentor_schedule_slot_delete',
      feature: 'reservation',
      location: 'mentor_schedule_dialog',
    });
    fireEvent.click(del);
    expect(trackButtonClick).not.toHaveBeenCalled();
  });

  it('a past slot row sends nothing and has no X', () => {
    const pastSlot: ParsedMentorTimeslot = fromPartial({
      id: 9,
      occurrenceId: 'occ-9',
      occurrenceUnix: 1784990000,
      start: new Date('2026-07-26T07:00:00'),
      end: new Date('2026-07-26T07:30:00'),
      durationMinutes: 30,
      type: 'ALLOW',
    });
    renderDialog(
      createMockSchedule({
        draftForSelectedDate: [pastSlot, ...mockDraftForSelectedDate],
      })
    );
    const row = screen
      .getByText('07:00 – 07:30')
      .closest('[aria-disabled]') as HTMLElement;
    expect(row).not.toBeNull();
    fireEvent.click(row);
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(trackButtonClick).not.toHaveBeenCalled();
    expect(payloadOf(row)).toBeNull();
    expect(within(row).queryByRole('button')).toBeNull();
  });

  it('＋ sends mentor_schedule_slot_add_open, and nothing when disabled', () => {
    const { unmount } = renderDialog();
    const addBtn = plusButton();
    expect(payloadOf(addBtn!)).toEqual({
      buttonId: 'mentor_schedule_slot_add_open',
      feature: 'reservation',
      location: 'mentor_schedule_dialog',
    });
    unmount();

    renderDialog(createMockSchedule({ isSaving: true }));
    expect(payloadOf(plusButton())).toBeNull();
  });

  it('AddSlotModal 建立 sends mentor_schedule_slot_add_confirm (取消 stays untracked, P2)', () => {
    renderDialog();
    fireEvent.click(plusButton());
    expect(payloadOf(screen.getByRole('button', { name: '建立' }))).toEqual({
      buttonId: 'mentor_schedule_slot_add_confirm',
      feature: 'reservation',
      location: 'add_slot_modal',
    });
    const addDialog = screen.getByRole('dialog', { name: '新增可預約時段' });
    expect(
      payloadOf(within(addDialog).getByRole('button', { name: '取消' }))
    ).toBeNull();
  });

  it('EditSlotModal 完成 sends mentor_schedule_slot_edit_confirm (取消 stays untracked, P2)', () => {
    renderDialog();
    fireEvent.click(slotRow('10:00 – 10:30'));
    expect(payloadOf(screen.getByRole('button', { name: '完成' }))).toEqual({
      buttonId: 'mentor_schedule_slot_edit_confirm',
      feature: 'reservation',
      location: 'edit_slot_modal',
    });
    const editDialog = screen.getByRole('dialog', { name: '編輯時段' });
    expect(
      payloadOf(within(editDialog).getByRole('button', { name: '取消' }))
    ).toBeNull();
  });

  it('儲存 sends mentor_schedule_save_click; nothing while loading the month or saving', () => {
    const { unmount } = renderDialog();
    expect(payloadOf(screen.getByRole('button', { name: '儲存' }))).toEqual({
      buttonId: 'mentor_schedule_save_click',
      feature: 'reservation',
      location: 'mentor_schedule_dialog',
    });
    unmount();

    const loading = renderDialog(createMockSchedule(), {
      ...mockReader,
      slotsSnapshot: { ...mockReader.slotsSnapshot, monthLoaded: false },
    });
    expect(payloadOf(screen.getByRole('button', { name: '儲存' }))).toBeNull();
    loading.unmount();

    renderDialog(createMockSchedule({ isSaving: true }));
    expect(
      payloadOf(screen.getByRole('button', { name: '儲存中...' }))
    ).toBeNull();
  });

  it('footer 取消 and the error-state 關閉 both send mentor_schedule_cancel', () => {
    const expected = {
      buttonId: 'mentor_schedule_cancel',
      feature: 'reservation',
      location: 'mentor_schedule_dialog',
    };
    const { unmount } = renderDialog();
    const main = screen.getAllByRole('dialog')[0];
    expect(
      payloadOf(within(main).getByRole('button', { name: '取消' }))
    ).toEqual(expected);
    unmount();

    renderDialog(createMockSchedule(), { ...mockReader, hasError: true });
    // The header X also reads 關閉 (sr-only); the footer one has no icon.
    const footerClose = screen
      .getAllByRole('button', { name: '關閉' })
      .find((b) => !b.querySelector('svg'));
    expect(payloadOf(footerClose!)).toEqual(expected);
  });

  it('取消 sends nothing while saving', () => {
    renderDialog(createMockSchedule({ isSaving: true }));
    const main = screen.getAllByRole('dialog')[0];
    expect(
      payloadOf(within(main).getByRole('button', { name: '取消' }))
    ).toBeNull();
  });
});
