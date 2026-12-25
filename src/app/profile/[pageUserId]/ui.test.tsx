import {
  render as rtlRender,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SessionContext, type SessionContextValue } from 'next-auth/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';
import {
  favoriteMentorsReadModel,
  resetFavoriteMentorsReadModel,
} from '@/lib/favorites';
import type { BookingCalendarReader } from '@/lib/profile/bookingAvailability';

// next/image requires width/height derived from a static-import object shape
// that Vitest's asset transform doesn't produce; irrelevant to the
// role-resolution gating logic under test here.
vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

// The reservation subtree pulls in dialogs/toasts/date logic unrelated to
// the flash-prevention gating this file tests - stub each with a marker so
// we can assert whether it rendered and inspect the props that matter here.
const bookingFormMock = vi.hoisted(() => ({
  lastProps: null as {
    isUserDataLoading?: boolean;
    reader?: BookingCalendarReader;
  } | null,
}));
vi.mock('@/components/profile/reservation/BookingForm', () => ({
  BookingForm: (props: {
    isUserDataLoading: boolean;
    reader?: BookingCalendarReader;
  }) => {
    bookingFormMock.lastProps = props;
    return (
      <div
        data-testid="booking-form"
        data-loading={String(props.isUserDataLoading)}
      />
    );
  },
}));
const scheduleCalendarMock = vi.hoisted(() => ({
  lastProps: null as {
    allowedDates?: string[];
    onMonthChange?: (date: Date) => void;
    getDateStatus?: (date: Date) => unknown;
    analytics?: unknown;
  } | null,
}));
vi.mock('@/components/profile/reservation/ScheduleCalendar', () => ({
  ScheduleCalendar: (props: {
    allowedDates?: string[];
    onMonthChange?: (date: Date) => void;
    getDateStatus?: (date: Date) => unknown;
  }) => {
    scheduleCalendarMock.lastProps = props;
    return <div data-testid="schedule-calendar" />;
  },
}));

import {
  PROFILE_SCHEDULE_CARD_CLASS_NAME,
  PROFILE_TABS_CONTENT_CLASS_NAME,
  PROFILE_TABS_ROW_HEIGHT_CLASS_NAME,
  PROFILE_TABS_TRIGGER_CLASS_NAME,
} from './profileLayoutClasses';
import {
  ProfilePageSkeleton,
  ProfileTabsSkeleton,
  ScheduleSkeleton,
} from './skeleton';
import ProfilePageUI from './ui';

const defaultGuestSession: SessionContextValue = {
  data: null,
  status: 'unauthenticated',
  update: async () => null,
};

function DefaultGuestWrapper({ children }: { children: React.ReactNode }) {
  return (
    <SessionContext.Provider value={defaultGuestSession}>
      {children}
    </SessionContext.Provider>
  );
}

function render(ui: React.ReactElement) {
  return rtlRender(ui, { wrapper: DefaultGuestWrapper });
}

function buildSchedule(): BookingCalendarReader {
  return {
    selectedDate: '2026-08-20',
    setSelectedDate: vi.fn(),
    allowedDates: [],
    slotsSnapshot: { slots: [], monthLoaded: true, reservationsLoaded: true },
    getDayBookingStatus: vi.fn(() => null),
    isFetching: false,
    reload: vi.fn(),
  };
}

function buildUserData(overrides: Partial<UserType> = {}): UserType {
  return {
    user_id: 123,
    name: 'Test Mentor',
    avatar: 'https://example.com/avatar.png',
    job_title: 'Engineer',
    company: 'XChange',
    is_mentor: false,
    want_position: [],
    want_skill: [],
    want_topic: [],
    have_skill: [],
    have_topic: [],
    ...overrides,
  };
}

const noop = () => {};

function baseProps(
  overrides: Partial<React.ComponentProps<typeof ProfilePageUI>> = {}
) {
  const sched = buildSchedule();
  return {
    userData: buildUserData(),
    userLoading: false,
    schedule: sched,
    scheduleLoaded: true,
    loginUserId: '',
    isIdentityResolved: false,
    canShowOwnerControls: false,
    avatarSrc: 'https://example.com/avatar.png',
    onReservation: noop,
    onEditProfile: noop,
    ...overrides,
  };
}

describe('ProfilePageUI - identity-resolution flash prevention', () => {
  it('renders neither owner-only button while canShowOwnerControls is false, even for the logged-in viewer', () => {
    render(<ProfilePageUI {...baseProps({ canShowOwnerControls: false })} />);

    expect(
      screen.queryByRole('button', { name: '編輯個人資訊' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '成為導師' })
    ).not.toBeInTheDocument();
  });

  it('renders the edit button once canShowOwnerControls is true for a mentor viewing their own profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: true,
        })}
      />
    );

    expect(
      screen.getByRole('button', { name: '編輯個人資訊' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '成為導師' })
    ).not.toBeInTheDocument();
  });

  it('renders only the edit button (without become-mentor) once canShowOwnerControls is true for a mentee viewing their own profile (#960)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: false }),
          canShowOwnerControls: true,
        })}
      />
    );

    expect(
      screen.getByRole('button', { name: '編輯個人資訊' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '成為導師' })
    ).not.toBeInTheDocument();
  });

  it('keeps BookingForm in its loading state while identity is still resolving, even once userData has loaded', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          userLoading: false,
          isIdentityResolved: false,
        })}
      />
    );

    expect(screen.getByTestId('booking-form')).toHaveAttribute(
      'data-loading',
      'true'
    );
  });

  it('lets BookingForm leave its loading state once both userData and identity have resolved', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          userLoading: false,
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.getByTestId('booking-form')).toHaveAttribute(
      'data-loading',
      'false'
    );
  });

  // Owner gating for the schedule editor now lives in container.tsx, which
  // decides whether to build the dialog at all (see container.test.tsx).
  // The UI's only contract is that it renders whatever editorDialog it is
  // handed, and renders nothing when handed none - asserting a role check
  // here would test a branch this component no longer owns.
  it('renders no schedule editor when the container withholds editorDialog', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
          canShowOwnerControls: true,
          editorDialog: undefined,
        })}
      />
    );

    expect(
      screen.queryByTestId('mentor-schedule-dialog')
    ).not.toBeInTheDocument();
  });

  it('renders the editorDialog the container injected', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
          canShowOwnerControls: true,
          editorDialog: <div data-testid="mentor-schedule-dialog" />,
        })}
      />
    );

    expect(screen.getByTestId('mentor-schedule-dialog')).toBeInTheDocument();
  });
});

describe('ProfilePageUI - calendar status-dot gating (#603)', () => {
  it('wires getDateStatus to schedule.getDayBookingStatus when the viewer owns the mentor profile', () => {
    const schedule = buildSchedule();
    (schedule.getDayBookingStatus as ReturnType<typeof vi.fn>).mockReturnValue(
      'PENDING'
    );

    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: true,
          schedule,
        })}
      />
    );

    const status = scheduleCalendarMock.lastProps?.getDateStatus?.(
      new Date(2026, 7, 20)
    );

    expect(status).toBe('PENDING');
    expect(schedule.getDayBookingStatus).toHaveBeenCalledWith('2026-08-20');
  });

  it('always returns null and never calls schedule.getDayBookingStatus when the viewer does not own the mentor profile', () => {
    const schedule = buildSchedule();

    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: false,
          schedule,
        })}
      />
    );

    const status = scheduleCalendarMock.lastProps?.getDateStatus?.(
      new Date(2026, 7, 20)
    );

    expect(status).toBeNull();
    expect(schedule.getDayBookingStatus).not.toHaveBeenCalled();
  });
});

// Booking-calendar clicks are a mentee funnel step (X-Tracker #1030); a mentor
// browsing dates on their own page must not count as a booking attempt.
describe('ProfilePageUI - booking calendar analytics gating (X-Tracker #1030)', () => {
  beforeEach(() => {
    scheduleCalendarMock.lastProps = null;
  });

  it('passes booking analytics when a visitor views the mentor profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: false,
          isIdentityResolved: true,
          schedule: buildSchedule(),
        })}
      />
    );

    expect(scheduleCalendarMock.lastProps?.analytics).toMatchObject({
      buttonIdPrefix: 'profile_booking',
      location: 'profile_booking_card',
    });
  });

  it('passes no analytics when the mentor views their own profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: true,
          isIdentityResolved: true,
          schedule: buildSchedule(),
        })}
      />
    );

    expect(scheduleCalendarMock.lastProps).not.toBeNull();
    expect(scheduleCalendarMock.lastProps?.analytics).toBeUndefined();
  });
  // Ownership needs the profile data, so the owner looks like a visitor until it loads.
  it('passes no analytics while the profile data is still loading', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: null,
          userLoading: true,
          canShowOwnerControls: true,
          isIdentityResolved: true,
          schedule: buildSchedule(),
        })}
      />
    );

    expect(scheduleCalendarMock.lastProps).not.toBeNull();
    expect(scheduleCalendarMock.lastProps?.analytics).toBeUndefined();
  });

  // While the session resolves, the owner still looks like a visitor.
  it('passes no analytics until the viewer identity is resolved', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          canShowOwnerControls: false,
          isIdentityResolved: false,
          schedule: buildSchedule(),
        })}
      />
    );

    expect(scheduleCalendarMock.lastProps).not.toBeNull();
    expect(scheduleCalendarMock.lastProps?.analytics).toBeUndefined();
  });
});

describe('ProfilePageUI - mentee B-1 v2 display sections and mentor gating (#598 / #960)', () => {
  it('displays B-1 summary bar, #industry hashtag, flat skill/topic lists, and the watched positions card on a mentee profile (#1000)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 123,
            is_mentor: false,
            avatar: '',
            job_title: 'Product Designer',
            company: 'Flow Studio',
            about: '喜歡透過研究理解使用者需求。',
            industry: '設計及創意相關業',
            years_of_experience: '1~3 年',
            location: '臺灣',
            workExperiences: [
              {
                job: 'Product Designer',
                company: 'Flow Studio',
                job_period_start: '2024',
                job_period_end: '至今',
                industry: '設計及創意相關業',
                job_location: '臺灣',
                description: '設計流程改善',
                is_primary: true,
              },
            ],
            personalLinks: [
              { platform: 'linkedin', url: 'https://www.linkedin.com/in/xh' },
              { platform: 'github', url: 'https://github.com/xh' },
            ],
            want_position: [
              { subject_group: 'uiux', subject: '產品設計／UIUX' },
              { subject_group: 'blank', subject: '  ' },
              { subject_group: 'fe', subject: '前端工程' },
            ],
            want_skill: [
              { subject_group: 'ux_research', subject: 'UX Research' },
              { subject_group: 'react', subject: 'React' },
            ],
            want_topic: [
              { subject_group: 'portfolio', subject: '作品集檢視' },
              { subject_group: 'career', subject: '職涯規劃' },
            ],
          }),
        })}
      />
    );

    expect(screen.getAllByText(/Product Designer/)[0]).toHaveTextContent(
      'Product Designer at Flow Studio'
    );
    expect(screen.getByAltText('Avatar of Test Mentor')).toHaveAttribute(
      'src',
      '/avatars/default_1.webp'
    );
    expect(screen.getByText('個人連結')).toBeInTheDocument();
    const ghLink = screen.getByRole('link', { name: 'GitHub' });
    expect(ghLink).toHaveAttribute(
      'data-analytics-location',
      'profile_links_section'
    );
    expect(
      document.querySelector('[data-analytics-location="profile_header"] a')
    ).toBeNull();
    const summaryGrid = screen.getByTestId('mentee-summary-grid');
    expect(within(summaryGrid).getByText('經驗')).toBeInTheDocument();
    expect(within(summaryGrid).getByText('地點')).toBeInTheDocument();
    expect(within(summaryGrid).getByText('探索方向')).toBeInTheDocument();
    expect(within(summaryGrid).getByText('個職位方向')).toBeInTheDocument();
    // Blank-subject positions are not counted (#1000).
    expect(
      within(summaryGrid).getByText('個職位方向').parentElement
    ).toHaveTextContent(/^2\s*個職位方向$/);

    expect(screen.getByTestId('mentee-industry-hashtag')).toHaveTextContent(
      '#設計及創意相關業'
    );
    expect(screen.getByText('交流偏好')).toBeInTheDocument();
    expect(screen.getByText('想加強的技能')).toBeInTheDocument();
    expect(screen.getByText('想了解的主題')).toBeInTheDocument();
    // Skills and topics are not tied to positions (#1000): all show at once.
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    for (const tag of ['UX Research', 'React', '作品集檢視', '職涯規劃']) {
      expect(screen.getByText(tag)).toBeInTheDocument();
    }

    const watchedCard = screen.getByTestId('mentee-watched-positions-card');
    expect(within(watchedCard).getByText('關注的職位')).toBeInTheDocument();
    expect(
      within(watchedCard)
        .getAllByRole('listitem')
        .map((li) => li.textContent)
    ).toEqual(['產品設計／UIUX', '前端工程']);
    expect(within(watchedCard).queryByRole('button')).not.toBeInTheDocument();
    expect(within(watchedCard).queryByText(/項技能/)).not.toBeInTheDocument();
  });

  it('shows skills/topics with or without positions and never splits them per position (#960 / #1000)', () => {
    // 1. Legacy Mentee: want_position=[] with non-empty want_skill / want_topic
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 301,
            is_mentor: false,
            want_position: [],
            want_skill: [{ subject_group: 'figma', subject: 'Figma' }],
            want_topic: [{ subject_group: 'resume', subject: '履歷健檢' }],
          }),
        })}
      />
    );

    expect(
      screen.queryByTestId('mentee-profile-empty-state')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('Figma')).toBeInTheDocument();
    expect(screen.getByText('履歷健檢')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('mentee-watched-positions-card')).getByText(
        '尚未選擇職位'
      )
    ).toBeInTheDocument();

    // 2. Mentee with two positions: still one flat list of skills, no tabs
    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 302,
            is_mentor: false,
            want_position: [
              { subject_group: 'uiux', subject: '產品設計' },
              { subject_group: 'pm', subject: '產品經理' },
            ],
            want_skill: [{ subject_group: 'figma', subject: 'Figma' }],
            want_topic: [],
          }),
        })}
      />
    );

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('Figma')).toBeInTheDocument();
    expect(
      screen.queryByText('尚未設定此方向的技能與主題')
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('mentee-watched-positions-card'))
        .getAllByRole('listitem')
        .map((li) => li.textContent)
    ).toEqual(['產品設計', '產品經理']);
  });

  it('ignores a stale per-position map left in window.localStorage, so every viewer sees the same backend data (#1000)', () => {
    window.localStorage.setItem(
      'xtalent:mentee-direction-map:v1:701',
      JSON.stringify({
        uiux: { skills: [], topics: [] },
        fe: { skills: ['react'], topics: [] },
      })
    );

    try {
      const { rerender } = render(
        <ProfilePageUI
          {...baseProps({
            userData: buildUserData({
              user_id: 701,
              is_mentor: false,
              workExperiences: [],
              want_position: [
                { subject_group: 'uiux', subject: '產品設計' },
                { subject_group: 'fe', subject: '前端工程' },
              ],
              want_skill: [{ subject_group: 'react', subject: 'React' }],
              want_topic: [],
            }),
          })}
        />
      );

      expect(screen.queryByText(/Engineer/)).not.toBeInTheDocument();
      expect(screen.getByText('React')).toBeInTheDocument();
      expect(
        screen.queryByText('尚未設定此方向的技能與主題')
      ).not.toBeInTheDocument();

      rerender(
        <ProfilePageUI
          {...baseProps({
            userData: buildUserData({
              user_id: 702,
              is_mentor: false,
              want_position: [
                { subject_group: 'uiux', subject: '產品設計' },
                { subject_group: 'fe', subject: '前端工程' },
              ],
              want_skill: [{ subject_group: 'react', subject: 'React' }],
              want_topic: [],
            }),
          })}
        />
      );

      expect(screen.getByText('React')).toBeInTheDocument();
    } finally {
      window.localStorage.clear();
    }
  });

  it('displays empty-state cards when Mentee optional profile fields are all empty (#960)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: false,
            job_title: '',
            company: '',
            about: '',
            industry: '',
            years_of_experience: '',
            location: '',
            want_position: [],
            want_skill: [],
            want_topic: [],
            workExperiences: [],
            educations: [],
            personalLinks: [],
          }),
        })}
      />
    );

    expect(screen.queryByTestId('mentee-summary-grid')).not.toBeInTheDocument();
    expect(screen.getByTestId('mentee-profile-empty-state')).toHaveTextContent(
      '尚未填寫個人資料'
    );
    expect(
      within(screen.getByTestId('mentee-watched-positions-card')).getByText(
        '尚未選擇職位'
      )
    ).toBeInTheDocument();
  });

  it('hides the mentee sections on a mentor profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            want_position: [{ subject_group: 'role', subject: 'PM' }],
            want_skill: [{ subject_group: 'skill', subject: 'Figma' }],
            want_topic: [{ subject_group: 'topic', subject: 'Career' }],
          }),
        })}
      />
    );

    expect(screen.queryByText('交流偏好')).not.toBeInTheDocument();
    expect(screen.queryByText('想加強的技能')).not.toBeInTheDocument();
    expect(screen.queryByText('想了解的主題')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('mentee-watched-positions-card')
    ).not.toBeInTheDocument();
  });

  it('never renders mentee-watched-positions-card while userLoading is true (#960)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userLoading: true,
          userData: buildUserData({ is_mentor: false }),
        })}
      />
    );
    expect(
      screen.queryByTestId('mentee-watched-positions-card')
    ).not.toBeInTheDocument();
  });
});

describe('ProfilePageUI - BookingForm visibility', () => {
  it('passes schedule directly as reader to BookingForm when schedule has no error (#942)', () => {
    const schedule = buildSchedule();
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
          schedule,
        })}
      />
    );
    expect(screen.getByTestId('booking-form')).toBeInTheDocument();
    expect(bookingFormMock.lastProps?.reader).toBe(schedule);
  });

  it('hides BookingForm when schedule has an error', () => {
    const schedule = buildSchedule();
    schedule.hasError = true;
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
          schedule,
        })}
      />
    );
    expect(screen.queryByTestId('booking-form')).not.toBeInTheDocument();
  });
});

describe('ProfilePageUI & ProfilePageSkeleton - design-hub page widths (#803 / #1006)', () => {
  it('caps the page at 1160px with 20/24/32px side padding and splits xl into a 688 + 48 + 360 grid so the right card lines up with the summary bar', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true, about: 'Mentor bio' }),
          isIdentityResolved: true,
        })}
      />
    );

    const page = screen.getByTestId('profile-page-container');
    expect(page).toHaveClass(
      'mx-auto',
      'max-w-[1160px]',
      'px-5',
      'md:px-6',
      'lg:px-8'
    );
    expect(page).not.toHaveClass('container');

    const columns = screen.getByTestId('profile-columns');
    expect(columns).toHaveClass(
      'xl:grid',
      'xl:grid-cols-[minmax(0,1fr)_360px]',
      'xl:gap-12'
    );
    expect(
      screen.getByRole('region', { name: '導師摘要資訊' })
    ).toBeInTheDocument();

    const calendarCardHeading = screen.getByText('可預約日期');
    const dateHeading = calendarCardHeading.nextElementSibling;
    expect(dateHeading).toHaveClass('md:text-3xl', 'xl:text-2xl');

    const sideColumn = screen.getByTestId('profile-side-column');
    expect(sideColumn).toHaveClass(
      'w-full',
      'md:max-w-[695px]',
      'xl:max-w-none'
    );
    expect(sideColumn.parentElement).toBe(columns);
    expect(sideColumn).toContainElement(
      screen.getByTestId('schedule-calendar')
    );
    for (const el of [
      sideColumn,
      ...Array.from(sideColumn.querySelectorAll('*')),
    ]) {
      expect(el.className).not.toMatch(/max-w-\[(335|414)px\]/);
    }
  });

  it('gives the mentee watched-positions card the same 360px side column', () => {
    render(
      <ProfilePageUI
        {...baseProps({ userData: buildUserData({ is_mentor: false }) })}
      />
    );

    const sideColumn = screen.getByTestId('profile-side-column');
    expect(sideColumn).toContainElement(
      screen.getByTestId('mentee-watched-positions-card')
    );
    expect(sideColumn.parentElement).toBe(
      screen.getByTestId('profile-columns')
    );
  });

  it('keeps ProfilePageSkeleton on the same container and columns as the loaded page, with summary bar and tabs placeholders', () => {
    const { container: skeletonContainer } = render(
      <ProfilePageSkeleton withTabs />
    );
    const skeletonPage = within(skeletonContainer).getByTestId(
      'profile-page-container'
    );
    const skeletonColumns =
      within(skeletonContainer).getByTestId('profile-columns');
    const skeletonSide = within(skeletonContainer).getByTestId(
      'profile-side-column'
    );
    expect(
      within(skeletonContainer).getByTestId('profile-summary-skeleton')
    ).toBeInTheDocument();
    expect(
      within(skeletonContainer).getByTestId('profile-tabs-skeleton')
    ).toBeInTheDocument();

    const { container: loadedContainer } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
        })}
      />
    );
    expect(skeletonPage.className).toBe(
      within(loadedContainer).getByTestId('profile-page-container').className
    );
    expect(skeletonColumns.className).toBe(
      within(loadedContainer).getByTestId('profile-columns').className
    );
    expect(skeletonSide.className).toBe(
      within(loadedContainer).getByTestId('profile-side-column').className
    );
  });

  it('renders summary bar and tabs placeholders while the profile itself is loading', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: null,
          userLoading: true,
          feedbackEnabled: true,
        })}
      />
    );

    expect(screen.getByTestId('profile-summary-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('profile-tabs-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('profile-content-skeleton')).toHaveClass(
      ...PROFILE_TABS_CONTENT_CLASS_NAME.split(/\s+/)
    );
    expect(screen.getByTestId('profile-side-column')).toBeInTheDocument();
  });

  it('skips the tabs placeholder and its top margin when feedback is disabled, because the loaded page has no tabs (#1006 review)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: null,
          userLoading: true,
          feedbackEnabled: false,
        })}
      />
    );

    expect(screen.queryByTestId('profile-tabs-skeleton')).toBeNull();
    const content = screen.getByTestId('profile-content-skeleton');
    for (const cls of PROFILE_TABS_CONTENT_CLASS_NAME.split(/\s+/)) {
      expect(content).not.toHaveClass(cls);
    }
    // Role is unknown while loading, so the summary placeholder stays (mentors
    // and filled mentee profiles both show a summary bar).
    expect(screen.getByTestId('profile-summary-skeleton')).toBeInTheDocument();
  });

  it('skips the tabs placeholder while loading a profile already known to be a mentee', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: false }),
          userLoading: true,
          feedbackEnabled: true,
        })}
      />
    );

    expect(screen.queryByTestId('profile-tabs-skeleton')).toBeNull();
  });

  it('lets ProfilePageSkeleton drop the tabs placeholder when withTabs is false', () => {
    render(<ProfilePageSkeleton withTabs={false} />);
    expect(screen.queryByTestId('profile-tabs-skeleton')).toBeNull();
    expect(screen.getByTestId('profile-content-skeleton')).not.toHaveClass(
      'mt-7'
    );
  });

  it('shares PROFILE_SCHEDULE_CARD_CLASS_NAME between the booking calendar card and its skeleton', () => {
    const cardClasses = PROFILE_SCHEDULE_CARD_CLASS_NAME.split(/\s+/);
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
        })}
      />
    );
    const loadedCard = screen
      .getByTestId('schedule-calendar')
      .closest('.rounded-2xl');
    expect(loadedCard).toHaveClass(...cardClasses);

    const { container } = render(<ScheduleSkeleton />);
    const skeletonCard = container.querySelector('.rounded-2xl');
    expect(skeletonCard).toHaveClass(
      ...cardClasses,
      'flex',
      'flex-col',
      'gap-4'
    );
  });
});

describe('ProfilePageUI - mentor tabs share layout constants with the skeleton (#1006)', () => {
  it('uses PROFILE_TABS_TRIGGER_CLASS_NAME and the same row height as ProfileTabsSkeleton', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
        })}
      />
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBeGreaterThan(0);
    for (const tab of tabs) {
      expect(tab).toHaveClass(
        ...PROFILE_TABS_TRIGGER_CLASS_NAME.split(/\s+/).filter(Boolean)
      );
      expect(tab).toHaveClass(PROFILE_TABS_ROW_HEIGHT_CLASS_NAME);
    }

    // 8px top padding below md (Design Hub .xt-profile-nav padding 8px 20px).
    const tabList = screen.getByRole('tablist');
    expect(tabList).toHaveClass('pt-2', 'md:pt-0', 'px-5', 'md:px-0');

    const { container } = render(<ProfileTabsSkeleton />);
    const skeletonRow = container.firstElementChild as HTMLElement;
    expect(skeletonRow).toHaveClass('pt-2', 'md:pt-0', 'px-5', 'md:px-0');
    expect(skeletonRow.children.length).toBeGreaterThan(0);
    for (const item of Array.from(skeletonRow.children)) {
      expect(item).toHaveClass(PROFILE_TABS_ROW_HEIGHT_CLASS_NAME, '-mb-px');
    }
  });
});

describe('ProfilePageUI - profile header (#1006)', () => {
  it('renders the name as the only <h1> with 24px mobile / 28px desktop bold type', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true, about: 'bio' }),
          isIdentityResolved: true,
        })}
      />
    );

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Test Mentor');
    expect(headings[0]).toHaveClass(
      'text-2xl',
      'leading-8',
      'font-bold',
      'lg:text-28',
      'lg:leading-9'
    );
  });

  it('sizes the avatar 88/96/112px with a 4px white ring and no shadow', () => {
    render(<ProfilePageUI {...baseProps()} />);

    const avatarFrame = screen.getByAltText('Avatar of Test Mentor')
      .parentElement as HTMLElement;
    expect(avatarFrame).toHaveClass(
      'size-[88px]',
      'md:size-24',
      'lg:size-28',
      'border-4',
      'border-background-white',
      'rounded-full'
    );
    expect(avatarFrame.className).not.toMatch(/shadow/);
  });

  it.each([
    ['mentor', true],
    ['mentee', false],
  ])(
    'places the %s owner 編輯個人資訊 pill in the header action slot next to the avatar',
    (_label, isMentor) => {
      render(
        <ProfilePageUI
          {...baseProps({
            userData: buildUserData({ is_mentor: isMentor }),
            isIdentityResolved: true,
            canShowOwnerControls: true,
          })}
        />
      );

      const actions = screen.getByTestId('profile-header-actions');
      const edit = within(actions).getByRole('button', {
        name: '編輯個人資訊',
      });
      expect(edit).toHaveClass(
        'h-11',
        'rounded-full',
        'px-3.5',
        'text-text-secondary'
      );
      expect(actions).toHaveClass(
        'col-start-2',
        'row-start-1',
        'justify-self-end',
        // Without self-start the grid stretches the slot and the buttons
        // drop 6-9px below the name (#1006 review).
        'self-start'
      );
      expect(actions).toHaveClass('md:col-start-3');
    }
  );

  it('stacks name and job title under the avatar on mobile and beside it from md', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true }),
          isIdentityResolved: true,
        })}
      />
    );

    const identity = screen.getByRole('heading', { level: 1 })
      .parentElement as HTMLElement;
    expect(identity).toHaveClass(
      'col-span-2',
      'row-start-2',
      'md:col-span-1',
      'md:col-start-2',
      'md:row-start-1',
      'md:pt-[52px]'
    );
    expect(identity).not.toHaveClass('items-center');
  });
});

describe('ProfilePageUI - multiline text whitespace preservation (#857)', () => {
  it('applies whitespace-pre-line and break-words to about and work experience description, and keeps personal_statement off the page', () => {
    const multilineAbout = '第一段自我介紹\n1. 產品策略\n2. 系統架構';
    const multilineStatement = '給導生的話第一行\n1. 請先準備問題\n2. 歡迎交流';
    const multilineJobDesc = '負責核心系統研發\n1. 帶領團隊重構\n2. 提升效能';

    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: multilineAbout,
            personal_statement: multilineStatement,
            workExperiences: [
              {
                job: 'Senior Engineer',
                company: 'XChange',
                job_period_start: '2022',
                job_period_end: '2025',
                job_location: 'TWN',
                industry: 'TECH',
                is_primary: true,
                description: multilineJobDesc,
              },
            ],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    const aboutHeading = screen.getByRole('heading', {
      level: 2,
      name: '關於我',
    });
    const aboutParagraph = screen.getByText(/第一段自我介紹/);
    expect(aboutHeading.nextElementSibling).toContainElement(aboutParagraph);
    expect(aboutParagraph).toHaveClass(
      'whitespace-pre-line',
      'break-words',
      'text-text-secondary',
      'leading-6'
    );
    expect(aboutParagraph?.textContent).toBe(multilineAbout);

    // 給導生的話 is no longer shown on the mentor page (#1009 Q8, Evan 12/05).
    expect(screen.queryByText('給導生的話')).not.toBeInTheDocument();
    expect(screen.queryByText(/給導生的話第一行/)).not.toBeInTheDocument();

    const jobTitleHeading = screen.getByRole('heading', {
      name: 'Senior Engineer',
    });
    expect(jobTitleHeading).toBeInTheDocument();
    const jobDescParagraph = jobTitleHeading.parentElement?.querySelector(
      'p.whitespace-pre-line'
    );
    expect(jobDescParagraph).toHaveClass('whitespace-pre-line', 'break-words');
    expect(jobDescParagraph?.textContent).toBe(multilineJobDesc);
  });
});

describe('ProfilePageUI - mentor summary bar and feedback tabs (#736)', () => {
  it('renders full-width 4-cell summary bar without industry row, renders #hashtag under 關於我 above self-intro, and switches between 簡介 and 評價 N tabs while keeping booking panel visible (#736)', async () => {
    const user = userEvent.setup();
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '關於導師的介紹文字',
            years_of_experience: '5~10 年',
            location: '台灣',
            industry: '設計及創意相關業',
            industries: [
              { subject_group: 'design', subject: '設計及創意相關業' },
            ],
            stats: {
              completed_meeting_count: 128,
              rating_count: 12,
              rating_average: 8.5,
            },
          }),
          feedback: {
            items: [
              {
                id: 'fb-1',
                authorName: '陳**',
                rating: 9,
                content: '分享了很具體的建議，也幫助我釐清下一步的方向。',
                createdAt: '2026-10-28T10:00:00Z',
              },
            ],
            totalRatingCount: 12,
            ratingAverage: 8.5,
            page: 1,
            pageSize: 10,
            hasLoaded: true,
            isLoading: false,
            error: null,
          },
          isIdentityResolved: true,
        })}
      />
    );

    const summaryRegion = screen.getByRole('region', { name: '導師摘要資訊' });
    expect(summaryRegion).toBeInTheDocument();
    expect(within(summaryRegion).queryByText('產業')).not.toBeInTheDocument();
    expect(
      within(summaryRegion).queryByText(/設計及創意相關業/)
    ).not.toBeInTheDocument();

    const aboutPanel = screen.getByRole('tabpanel', { name: '簡介' });
    const aboutHeading = within(aboutPanel).getByText('關於我');
    const hashtagEl = within(aboutPanel).getByTestId('mentor-industry-hashtag');
    const aboutBody = within(aboutPanel).getByText('關於導師的介紹文字');

    expect(aboutHeading.tagName).toBe('H2');
    expect(aboutHeading).toHaveClass('mb-5', 'md:text-xl', 'font-bold');
    expect(hashtagEl).toHaveTextContent('#設計及創意相關業');
    expect(hashtagEl).toHaveClass(
      'text-brand-700',
      'text-sm',
      'font-medium',
      'mb-3'
    );
    expect(aboutHeading.nextElementSibling).toBe(hashtagEl);
    expect(hashtagEl.nextElementSibling).toContainElement(aboutBody);
    expect(aboutPanel).not.toHaveTextContent('經驗');
    expect(within(aboutPanel).queryByText('產業')).not.toBeInTheDocument();
    expect(screen.getByText('可預約日期')).toBeInTheDocument();

    const feedbackTab = screen.getByRole('tab', { name: /評價\s*12/ });
    await user.click(feedbackTab);

    expect(screen.getByTestId('mentor-feedback-summary')).toHaveTextContent(
      /^8\.5\s*\/ 10$/
    );
    expect(
      screen.getByText('分享了很具體的建議，也幫助我釐清下一步的方向。')
    ).toBeInTheDocument();
    expect(screen.getByText('可預約日期')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-calendar')).toBeInTheDocument();
  });

  it('normalizes leading # in mentor industry and falls back to industries[0] when industry string is empty (#736)', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '自我介紹',
            industry: '##軟體及網路相關業',
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.getByTestId('mentor-industry-hashtag')).toHaveTextContent(
      '#軟體及網路相關業'
    );

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '自我介紹',
            industry: '',
            industries: [
              { subject_group: 'design', subject: '設計及創意相關業' },
            ],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.getByTestId('mentor-industry-hashtag')).toHaveTextContent(
      '#設計及創意相關業'
    );
  });

  it('renders 關於我 with #hashtag (without empty bio paragraph) when mentor about is empty, and hides 關於我 when industry contains only # and whitespace (#736)', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '',
            industry: '設計及創意相關業',
            personal_statement: '歡迎帶著作品集來交流',
          }),
          isIdentityResolved: true,
        })}
      />
    );

    const aboutPanel = screen.getByRole('tabpanel', { name: '簡介' });
    const aboutHeading = within(aboutPanel).getByText('關於我');
    const hashtagEl = within(aboutPanel).getByTestId('mentor-industry-hashtag');
    expect(aboutHeading).toBeInTheDocument();
    expect(hashtagEl).toHaveTextContent('#設計及創意相關業');
    expect(hashtagEl).not.toHaveClass('mb-3');
    expect(hashtagEl.nextElementSibling).toBeNull();
    expect(
      within(aboutPanel).queryByText('給導生的話')
    ).not.toBeInTheDocument();

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '',
            industry: '###   ',
            personal_statement: '歡迎帶著作品集來交流',
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(
      within(aboutPanel).queryByTestId('mentor-industry-hashtag')
    ).not.toBeInTheDocument();
    expect(within(aboutPanel).queryByText('關於我')).not.toBeInTheDocument();
    expect(
      within(aboutPanel).queryByText('給導生的話')
    ).not.toBeInTheDocument();
  });

  it('hides both rating and completed 1-on-1 cells when both are 0 and shows empty state in 評價 0 tab (#736)', async () => {
    const user = userEvent.setup();
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            years_of_experience: '5~10 年',
            location: '台灣',
            stats: {
              completed_meeting_count: 0,
              rating_count: 0,
              rating_average: null,
            },
          }),
          feedback: {
            items: [],
            totalRatingCount: 0,
            ratingAverage: null,
            completedMeetingCount: 0,
            hasLoaded: true,
            isLoading: false,
            error: null,
          },
          isIdentityResolved: true,
        })}
      />
    );

    const summaryRegion = screen.getByRole('region', { name: '導師摘要資訊' });
    expect(within(summaryRegion).queryByText('評分')).not.toBeInTheDocument();
    expect(
      within(summaryRegion).queryByText('已完成 1-on-1')
    ).not.toBeInTheDocument();
    expect(within(summaryRegion).getByText('經驗')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('地點')).toBeInTheDocument();

    const feedbackTab = screen.getByRole('tab', { name: /評價\s*0/ });
    await user.click(feedbackTab);

    expect(screen.getByText('目前還沒有評價')).toBeInTheDocument();
    expect(
      screen.getByText('完成會談後，學員的評價會顯示在這裡。')
    ).toBeInTheDocument();
  });

  it('independently hides only rating cell when rating_count is 0 or only completed 1-on-1 cell when completed_meeting_count is 0 (#736)', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            years_of_experience: '5~10 年',
            location: '台灣',
            stats: {
              completed_meeting_count: 25,
              rating_count: 0,
              rating_average: null,
            },
          }),
          feedback: {
            items: [],
            totalRatingCount: 0,
            ratingAverage: null,
            completedMeetingCount: 25,
            hasLoaded: true,
            isLoading: false,
            error: null,
          },
          isIdentityResolved: true,
        })}
      />
    );

    const summaryRegion = screen.getByRole('region', { name: '導師摘要資訊' });
    expect(within(summaryRegion).queryByText('評分')).not.toBeInTheDocument();
    expect(
      within(summaryRegion).getByText('已完成 1-on-1')
    ).toBeInTheDocument();
    expect(within(summaryRegion).getByText('25')).toBeInTheDocument();

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            years_of_experience: '5~10 年',
            location: '台灣',
            stats: {
              completed_meeting_count: 0,
              rating_count: 6,
              rating_average: 9.0,
            },
          }),
          feedback: {
            items: [
              {
                id: 'fb-solo',
                authorName: '林**',
                rating: 9,
                content: '建議很具體。',
                createdAt: '2026-10-28T10:00:00Z',
              },
            ],
            totalRatingCount: 6,
            ratingAverage: 9.0,
            completedMeetingCount: 0,
            hasLoaded: true,
            isLoading: false,
            error: null,
          },
          isIdentityResolved: true,
        })}
      />
    );

    expect(within(summaryRegion).getByText('評分')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('9.0')).toBeInTheDocument();
    expect(
      within(summaryRegion).queryByText('已完成 1-on-1')
    ).not.toBeInTheDocument();
  });

  it('does not render mentor summary bar or feedback tabs on a mentee profile (is_mentor: false) (#736)', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: false,
            about: '學員自我介紹',
            years_of_experience: '1~3 年',
            industry: '軟體及網路相關業',
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(
      screen.queryByRole('region', { name: '導師摘要資訊' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: '導師頁面分頁' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('mentor-feedback-section')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('mentor-industry-hashtag')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('mentee-industry-hashtag')).toHaveTextContent(
      '#軟體及網路相關業'
    );
    expect(screen.getByText('學員自我介紹')).toBeInTheDocument();
  });

  it('keeps feedback strictly read-only when mentor views their own profile (canShowOwnerControls: true) (#736)', async () => {
    const user = userEvent.setup();
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            stats: {
              completed_meeting_count: 18,
              rating_count: 2,
              rating_average: 8.5,
            },
          }),
          feedback: {
            items: [
              {
                id: 'fb-owner-1',
                authorName: '陳**',
                rating: 9,
                content: '導師給予非常實用的職涯方向建議。',
                createdAt: '2026-10-28T10:00:00Z',
              },
            ],
            totalRatingCount: 2,
            ratingAverage: 8.5,
            hasLoaded: true,
            isLoading: false,
            error: null,
          },
          loginUserId: '123',
          isIdentityResolved: true,
          canShowOwnerControls: true,
        })}
      />
    );

    expect(
      screen.getByRole('button', { name: '編輯個人資訊' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /評價\s*2/ }));

    const feedbackSection = screen.getByTestId('mentor-feedback-section');
    expect(
      within(feedbackSection).getByText('導師給予非常實用的職涯方向建議。')
    ).toBeInTheDocument();
    expect(
      within(feedbackSection).queryByRole('button', {
        name: /修改|編輯|刪除|回覆|檢舉/,
      })
    ).not.toBeInTheDocument();
  });

  it('preserves SSR userData.stats and shows unavailable prompt without pagination when feedback endpoint returns 404 fallback empty state (#736)', async () => {
    const user = userEvent.setup();
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            stats: {
              completed_meeting_count: 64,
              rating_count: 12,
              rating_average: 9.2,
            },
          }),
          feedback: {
            items: [],
            totalRatingCount: 0,
            ratingAverage: null,
            completedMeetingCount: null,
            hasLoaded: true,
            isFallbackEmpty: true,
            isLoading: false,
            error: null,
          },
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.getByText('9.2')).toBeInTheDocument();
    expect(screen.getByText('64')).toBeInTheDocument();

    const feedbackTab = screen.getByRole('tab', { name: /評價\s*12/ });
    expect(feedbackTab).toBeInTheDocument();
    await user.click(feedbackTab);

    const feedbackSection = screen.getByTestId('mentor-feedback-section');
    expect(within(feedbackSection).getByText('9.2')).toBeInTheDocument();
    expect(
      within(feedbackSection).queryByText('12 則會談評價')
    ).not.toBeInTheDocument();
    expect(
      within(feedbackSection).getByText('目前暫無法顯示評價內容，請稍後再試。')
    ).toBeInTheDocument();
    expect(
      within(feedbackSection).queryByRole('list', { name: '會談評價列表' })
    ).not.toBeInTheDocument();
    expect(
      within(feedbackSection).queryByRole('navigation', { name: '評價分頁' })
    ).not.toBeInTheDocument();
    expect(
      within(feedbackSection).queryByRole('combobox', { name: '評價排序' })
    ).not.toBeInTheDocument();
  });
});

describe('ProfilePageUI - mentor bookmark button gating (#758)', () => {
  it('renders the bookmark button for a visitor viewing a mentor profile without Email/notification copy', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 123,
            name: 'Zahra Mirzakhani',
            is_mentor: true,
          }),
          loginUserId: '999',
          isIdentityResolved: true,
          canShowOwnerControls: false,
        })}
      />
    );

    const bookmarkBtn = screen.getByRole('button', {
      name: '收藏 Zahra Mirzakhani',
    });
    expect(bookmarkBtn).toBeInTheDocument();
    expect(bookmarkBtn.textContent).toBe('');
    expect(screen.queryByText(/新時段通知/)).not.toBeInTheDocument();
  });

  it('hides the bookmark button on the mentor owner profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 123,
            name: 'Zahra Mirzakhani',
            is_mentor: true,
          }),
          loginUserId: '123',
          isIdentityResolved: true,
          canShowOwnerControls: true,
        })}
      />
    );

    expect(
      screen.queryByRole('button', { name: /收藏 Zahra Mirzakhani/ })
    ).not.toBeInTheDocument();
  });

  it('hides the bookmark button on a non-mentor profile', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 456,
            name: 'Alex Mentee',
            is_mentor: false,
          }),
          loginUserId: '999',
          isIdentityResolved: true,
          canShowOwnerControls: false,
        })}
      />
    );

    expect(
      screen.queryByRole('button', { name: /收藏 Alex Mentee/ })
    ).not.toBeInTheDocument();
  });

  it('withholds the bookmark button while identity is still resolving', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 123,
            name: 'Zahra Mirzakhani',
            is_mentor: true,
          }),
          loginUserId: '',
          isIdentityResolved: false,
          canShowOwnerControls: false,
        })}
      />
    );

    expect(
      screen.queryByRole('button', { name: /收藏 Zahra Mirzakhani/ })
    ).not.toBeInTheDocument();
  });

  it('stores a complete mentorSnapshot in favoriteMentorsReadModel when toggling bookmark from profile page (#757 / #908)', async () => {
    resetFavoriteMentorsReadModel();
    favoriteMentorsReadModel.setTransport({
      fetchFavoriteMentors: vi.fn().mockResolvedValue([]),
      addFavoriteMentor: vi.fn().mockResolvedValue(undefined),
      removeFavoriteMentor: vi.fn().mockResolvedValue(undefined),
    });
    favoriteMentorsReadModel.seed('999', []);

    const sessionContextValue: SessionContextValue = {
      data: {
        user: {
          id: '999',
          email: 'mentee@example.com',
          name: 'Mentee Viewer',
          onBoarding: true,
          isMentor: false,
        },
        accessToken: 'mock-token',
        expires: '2099-01-01T00:00:00.000Z',
      },
      status: 'authenticated',
      update: async () => null,
    };

    try {
      const user = userEvent.setup();
      render(
        <SessionContext.Provider value={sessionContextValue}>
          <ProfilePageUI
            {...baseProps({
              userData: buildUserData({
                user_id: 123,
                name: 'Zahra Mirzakhani',
                job_title: 'Senior UX Designer',
                company: 'CreativeUX Design Studio',
                is_mentor: true,
                have_topic: [{ subject_group: 'CAREER', subject: '職涯規劃' }],
              }),
              loginUserId: '999',
              isIdentityResolved: true,
              canShowOwnerControls: false,
            })}
          />
        </SessionContext.Provider>
      );

      await user.click(
        screen.getByRole('button', { name: '收藏 Zahra Mirzakhani' })
      );

      await waitFor(() => {
        expect(
          favoriteMentorsReadModel.getMentorState('999', 123).isFavorited
        ).toBe(true);
      });
      const storedMentor =
        favoriteMentorsReadModel.getSnapshot('999')?.mentors[0];
      expect(storedMentor).toMatchObject({
        user_id: 123,
        name: 'Zahra Mirzakhani',
        job_title: 'Senior UX Designer',
        company: 'CreativeUX Design Studio',
        have_topic: ['CAREER'],
      });
      expect(storedMentor?.avatar).toBeTruthy();
    } finally {
      resetFavoriteMentorsReadModel();
    }
  });
});

describe('ProfilePageUI - personal links with GitHub (#862)', () => {
  it.each([false, true])(
    'renders GitHub between YouTube and 個人網站 alongside Facebook as external links when is_mentor=%s',
    (isMentor) => {
      render(
        <ProfilePageUI
          {...baseProps({
            userData: buildUserData({
              is_mentor: isMentor,
              personalLinks: [
                { platform: 'website', url: 'https://portfolio.dev' },
                { platform: 'github', url: 'https://github.com/octocat' },
                { platform: 'github', url: 'https://gitlab.com/imposter' },
                { platform: 'youtube', url: 'https://youtube.com/@octocat' },
                {
                  platform: 'facebook',
                  url: 'https://www.facebook.com/octocat',
                },
              ],
            }),
            isIdentityResolved: true,
          })}
        />
      );

      const links = screen.getAllByRole('link');
      expect(links.map((el) => el.getAttribute('aria-label'))).toEqual([
        'Facebook',
        'YouTube',
        'GitHub',
        '個人網站',
      ]);

      const githubLink = screen.getByRole('link', { name: 'GitHub' });
      expect(githubLink).toHaveAttribute('href', 'https://github.com/octocat');
      expect(githubLink).toHaveAttribute('target', '_blank');
      expect(githubLink).toHaveAttribute('rel', 'noopener noreferrer');
      expect(githubLink).toHaveAttribute(
        'data-analytics-param-platform',
        'github'
      );
    }
  );
});

describe('ProfilePageUI feature flags disabled behavior (#913)', () => {
  it('hides bookmark button, rating score, and TabsList while preserving experience, location, completed meetings, and intro sections', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '資深產品設計經驗分享',
            years_of_experience: '5~10 年',
            location: '台灣',
            stats: {
              completed_meeting_count: 18,
              rating_count: 9,
              rating_average: 9.5,
            },
          }),
          isIdentityResolved: true,
          showBookmark: false,
          feedbackEnabled: false,
        })}
      />
    );

    expect(
      screen.queryByRole('button', { name: /收藏/ })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: '導師頁面分頁' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('評分')).not.toBeInTheDocument();
    expect(screen.getByText('資深產品設計經驗分享')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('台灣')).toBeInTheDocument();
  });

  it('relies solely on canShowOwnerControls without re-comparing loginUserId and reads schedule state directly from BookingCalendarReader (#945)', () => {
    const onMonthChange = vi.fn();
    const schedule: BookingCalendarReader = {
      ...buildSchedule(),
      allowedDates: ['2026-08-25'],
      onMonthChange,
    };

    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            user_id: 123,
            name: 'Single Source Mentor',
            is_mentor: true,
          }),
          schedule,
          loginUserId: '123',
          isIdentityResolved: true,
          canShowOwnerControls: false,
        })}
      />
    );

    // Even if loginUserId happens to equal user_id, canShowOwnerControls=false is authoritative
    expect(
      screen.getByRole('button', { name: '收藏 Single Source Mentor' })
    ).toBeInTheDocument();
    expect(scheduleCalendarMock.lastProps?.allowedDates).toEqual([
      '2026-08-25',
    ]);

    const nextMonth = new Date(2026, 8, 1);
    scheduleCalendarMock.lastProps?.onMonthChange?.(nextMonth);
    expect(onMonthChange).toHaveBeenCalledWith(nextMonth);
  });
});

describe('ProfilePageUI - divider lines between profile blocks (#1009 Q8)', () => {
  const blockOf = (name: string) =>
    screen.getByRole('heading', { level: 2, name }).parentElement;

  const workExperience = {
    job: 'Senior Engineer',
    company: 'XChange',
    job_period_start: '2022',
    job_period_end: '2025',
    job_location: 'TWN',
    industry: 'TECH',
    is_primary: true,
    description: '',
  };
  const education = {
    school: '國立臺灣大學',
    subject: '資訊工程學系',
    education_period_start: '2014',
    education_period_end: '2018',
  };

  it('puts a 1px background-border divider (36/32px, 28/28px on mobile) above every mentor block except the first', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '你好',
            have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
            have_skill: [{ subject_group: 'figma', subject: 'Figma' }],
            workExperiences: [workExperience],
            educations: [education],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(blockOf('關於我')).not.toHaveClass('border-t');
    for (const name of ['服務與專長', '工作經驗', '教育經歷', '個人連結']) {
      expect(blockOf(name)).toHaveClass(
        'border-background-border',
        'border-t',
        'mt-7',
        'pt-7',
        'md:mt-9',
        'md:pt-8'
      );
    }
  });

  it('leaves no dangling divider above 服務與專長 when the mentor has no 關於我 block', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '',
            industry: '',
            industries: [],
            have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
            workExperiences: [workExperience],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.queryByText('關於我')).not.toBeInTheDocument();
    expect(blockOf('服務與專長')).not.toHaveClass('border-t');
    expect(blockOf('工作經驗')).toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');
  });

  it('hides 關於我 and leaves no dangling divider when the mentor about is whitespace-only', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '  \n\t  ',
            industry: '',
            industries: [],
            personal_statement: '歡迎帶著作品集來交流',
            have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.queryByText('關於我')).not.toBeInTheDocument();
    expect(screen.queryByText('給導生的話')).not.toBeInTheDocument();
    expect(blockOf('服務與專長')).not.toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');
  });

  it('leaves no dangling divider above 服務與專長 when a whitespace-only mentor about is the only earlier content', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '   ',
            industry: '',
            industries: [],
            have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.queryByText('關於我')).not.toBeInTheDocument();
    expect(blockOf('服務與專長')).not.toHaveClass('border-t');
  });

  it('leaves no dangling divider above 工作經驗 or 個人連結 when every earlier mentor block is hidden', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '',
            workExperiences: [workExperience],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(blockOf('工作經驗')).not.toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true, about: '' }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(blockOf('個人連結')).not.toHaveClass('border-t');
  });

  it('never renders 給導生的話 and does not count a saved personal_statement as a block (#1009 Q8, Evan 12/05)', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '',
            personal_statement: '歡迎帶著作品集來交流',
            have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.queryByText('給導生的話')).not.toBeInTheDocument();
    expect(screen.queryByText('歡迎帶著作品集來交流')).not.toBeInTheDocument();
    expect(blockOf('服務與專長')).not.toHaveClass('border-t');

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: true,
            about: '你好',
            personal_statement: '歡迎帶著作品集來交流',
          }),
          isIdentityResolved: true,
        })}
      />
    );

    expect(screen.queryByText('給導生的話')).not.toBeInTheDocument();
    expect(blockOf('關於我')).not.toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');
  });

  it('separates consecutive mentee blocks and drops the divider of a hidden first block', () => {
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: false,
            about: '',
            industry: '',
            want_skill: [{ subject_group: 'react', subject: 'React' }],
            workExperiences: [workExperience],
            educations: [education],
          }),
        })}
      />
    );

    expect(screen.queryByText('關於我')).not.toBeInTheDocument();
    expect(blockOf('交流偏好')).not.toHaveClass('border-t');
    for (const name of ['工作經驗', '教育經歷', '個人連結']) {
      expect(blockOf(name)).toHaveClass('border-background-border', 'border-t');
    }
  });
});

describe('ProfilePageUI - mentee default illustration avatar (#1009 Q9)', () => {
  const avatarImg = () => screen.getByAltText('Avatar of Test Mentor');

  it.each([
    ['empty string', ''],
    ['null', null],
    ['undefined', undefined],
    ['whitespace', '   '],
  ])(
    'shows the mentee default illustration when a mentee avatar is %s, ignoring the container photo fallback',
    (_label, avatar) => {
      render(
        <ProfilePageUI
          {...baseProps({
            userData: buildUserData({
              is_mentor: false,
              avatar: avatar as string,
            }),
            avatarSrc: '/_next/static/media/default-avatar.png',
          })}
        />
      );

      expect(avatarImg()).toHaveAttribute('src', '/avatars/default_1.webp');
    }
  );

  it('keeps a mentee’s own uploaded photo', () => {
    const own = 'https://s3.amazonaws.com/bucket/files/7/avatar?v=3';
    render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: false, avatar: own }),
          avatarSrc: own,
        })}
      />
    );

    expect(avatarImg()).toHaveAttribute('src', own);
  });

  it('keeps a mentee’s chosen illustration (preset code or URL)', () => {
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: false, avatar: 'default_4' }),
        })}
      />
    );
    expect(avatarImg()).toHaveAttribute('src', '/avatars/default_4.webp');

    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({
            is_mentor: false,
            avatar: '/avatars/default_6.webp',
          }),
        })}
      />
    );
    expect(avatarImg()).toHaveAttribute('src', '/avatars/default_6.webp');
  });

  it('keeps the mentor real-photo rule: a mentor without an avatar uses the container photo fallback, not the mentee illustration', () => {
    const fallback = '/_next/static/media/default-avatar.png';
    const { rerender } = render(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true, avatar: '' }),
          avatarSrc: fallback,
          isIdentityResolved: true,
        })}
      />
    );
    expect(avatarImg()).toHaveAttribute('src', fallback);

    const photo = 'https://s3.amazonaws.com/bucket/files/9/avatar?v=1';
    rerender(
      <ProfilePageUI
        {...baseProps({
          userData: buildUserData({ is_mentor: true, avatar: photo }),
          avatarSrc: photo,
          isIdentityResolved: true,
        })}
      />
    );
    expect(avatarImg()).toHaveAttribute('src', photo);
  });
});
