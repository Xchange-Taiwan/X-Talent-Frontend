import { act, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

import {
  WELCOME_CARD_FLIP_DURATION_MS,
  WELCOME_CARD_FLIP_FALLBACK_MS,
  WELCOME_CARD_INTRO_DELAY_MS,
  type WelcomeFlipCardPhase,
} from './useWelcomeFlipCardMotion';
import {
  getWelcomeFlipCardMotionClasses,
  WelcomeFlipCard,
} from './WelcomeFlipCard';

/** Class fragments that put the card into a 3D rendering context. */
const THREE_D_FRAGMENTS = [
  'preserve-3d',
  'backface-visibility',
  'perspective',
  'rotateY',
] as const;

function allClasses(phase: WelcomeFlipCardPhase, isFlipped: boolean) {
  const c = getWelcomeFlipCardMotionClasses({ phase, isFlipped });
  return [c.stage, c.rotator, c.front, c.back].join(' ');
}

const originalMatchMedia = window.matchMedia;

function restoreMatchMedia() {
  window.matchMedia = originalMatchMedia;
}

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = (query: string) =>
    ({
      matches: reduce && query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

/**
 * matchMedia whose reduced-motion answer can change at runtime and notifies
 * `change` listeners, like a user toggling the OS setting mid-session.
 */
function mockSwitchableReducedMotion() {
  let reduce = false;
  const listeners = new Set<() => void>();
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return reduce && query.includes('prefers-reduced-motion: reduce');
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        listeners.delete(listener),
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
  return {
    setReduce(next: boolean) {
      reduce = next;
      act(() => {
        listeners.forEach((listener) => listener());
      });
    },
  };
}

function renderCard(
  props: Partial<React.ComponentProps<typeof WelcomeFlipCard>> = {}
) {
  return render(
    <WelcomeFlipCard
      variant="mentor"
      name="Zahra Mirzakhani"
      avatarSrc="/avatar.png"
      jobTitle="Senior UX Designer"
      company="CreativeUX"
      {...props}
    />
  );
}

describe('getWelcomeFlipCardMotionClasses (#1004 blur fix, option B)', () => {
  it.each([false, true])(
    'keeps the resting card free of any 3D context (flipped=%s) so text stays crisp',
    (isFlipped) => {
      for (const phase of ['rest', 'settle'] as const) {
        const classes = allClasses(phase, isFlipped);
        for (const fragment of THREE_D_FRAGMENTS) {
          expect(classes).not.toContain(fragment);
        }
      }
    }
  );

  it('uses a plain 2D -1.5deg tilt at rest on both faces, lifts 3px on hover and drops tilt for reduced motion', () => {
    for (const isFlipped of [false, true]) {
      const { rotator } = getWelcomeFlipCardMotionClasses({
        phase: 'rest',
        isFlipped,
      });
      expect(rotator).toContain(
        'motion-safe:[transform:rotate(-1.5deg)_translateY(0px)]'
      );
      expect(rotator).toContain(
        'motion-safe:group-hover:[transform:rotate(0deg)_translateY(-3px)]'
      );
      expect(rotator).toContain('motion-reduce:[transform:none]');
    }
  });

  it.each(['prepare', 'flipping'] as const)(
    'enables 3D only while the flip runs (%s)',
    (phase) => {
      const front = getWelcomeFlipCardMotionClasses({
        phase,
        isFlipped: false,
      });
      expect(front.stage).toContain('[perspective:1400px]');
      expect(front.rotator).toContain('[transform-style:preserve-3d]');
      expect(front.rotator).toContain(
        '[transform:rotateY(0deg)_rotate(-1.5deg)_translateY(0px)]'
      );
      expect(front.front).toContain('[backface-visibility:hidden]');
      expect(front.back).toContain('[backface-visibility:hidden]');
      expect(front.back).toContain('[transform:rotateY(180deg)]');

      const back = getWelcomeFlipCardMotionClasses({ phase, isFlipped: true });
      expect(back.rotator).toContain(
        '[transform:rotateY(180deg)_rotate(1.5deg)_translateY(0px)]'
      );
    }
  );

  it('animates the flip over 0.55s (latest v76 / v8) only in the flipping phase', () => {
    expect(WELCOME_CARD_FLIP_DURATION_MS).toBe(550);
    expect(WELCOME_CARD_FLIP_FALLBACK_MS).toBe(600);
    expect(
      getWelcomeFlipCardMotionClasses({ phase: 'flipping', isFlipped: true })
        .rotator
    ).toContain('duration-[550ms]');
    expect(
      getWelcomeFlipCardMotionClasses({ phase: 'rest', isFlipped: false })
        .rotator
    ).toContain('motion-safe:duration-[550ms]');
    expect(
      allClasses('flipping', true) + allClasses('rest', false)
    ).not.toContain('950ms');
    for (const phase of ['prepare', 'settle'] as const) {
      expect(
        getWelcomeFlipCardMotionClasses({ phase, isFlipped: true }).rotator
      ).toContain('transition-none');
    }
  });

  it('hides the inactive face with visibility at rest instead of a backface rotation', () => {
    const front = getWelcomeFlipCardMotionClasses({
      phase: 'rest',
      isFlipped: false,
    });
    expect(front.back).toContain('invisible');
    expect(front.front).not.toContain('invisible');
    const back = getWelcomeFlipCardMotionClasses({
      phase: 'rest',
      isFlipped: true,
    });
    expect(back.front).toContain('invisible');
    expect(back.back).not.toContain('invisible');
  });
});

describe('WelcomeFlipCard motion (#1004)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreMatchMedia();
  });

  it('shows the back face first, then flips to the front after ~0.5s and returns to 2D', () => {
    mockReducedMotion(false);
    renderCard();

    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');
    expect(WELCOME_CARD_INTRO_DELAY_MS).toBe(500);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mentor-card-back')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
    expect(rotator.className).not.toContain('preserve-3d');

    act(() => {
      vi.advanceTimersByTime(WELCOME_CARD_INTRO_DELAY_MS);
    });
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
    // 3D is on only while the flip animates.
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    act(() => {
      vi.advanceTimersByTime(WELCOME_CARD_FLIP_DURATION_MS + 100);
    });
    expect(rotator.className).not.toContain('preserve-3d');
    expect(rotator.className).toContain(
      'motion-safe:[transform:rotate(-1.5deg)_translateY(0px)]'
    );
  });

  it('returns to 2D as soon as the flip transition ends', () => {
    mockReducedMotion(false);
    renderCard({ playIntro: false });
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');

    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    fireEvent.transitionEnd(rotator, { propertyName: 'transform' });
    expect(rotator.className).not.toContain('preserve-3d');
    expect(flip).toHaveAttribute('aria-pressed', 'true');
  });

  it('skips the intro, the tilt and the 3D flip when the user prefers reduced motion, but still flips by keyboard', () => {
    mockReducedMotion(true);
    renderCard();

    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(flip).toHaveAttribute('aria-pressed', 'false');

    // Native <button>: Enter/Space dispatch click.
    flip.focus();
    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
    expect(rotator.className).not.toContain('preserve-3d');
    expect(screen.getByTestId('mentor-card-back')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
  });

  it('lets a click during the intro take over: flips to the front once and the intro timer never re-flips', () => {
    mockReducedMotion(false);
    renderCard();
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');
    expect(flip).toHaveAttribute('aria-pressed', 'true');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    act(() => {
      vi.advanceTimersByTime(
        WELCOME_CARD_INTRO_DELAY_MS + WELCOME_CARD_FLIP_DURATION_MS + 100
      );
    });
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(rotator.className).not.toContain('preserve-3d');
    expect(rotator.className).toContain(
      'motion-safe:[transform:rotate(-1.5deg)_translateY(0px)]'
    );
  });

  it('keeps 編輯資料 disabled and out of the tab order while the intro shows the back face', () => {
    mockReducedMotion(false);
    const onEditProfile = vi.fn();
    renderCard({ onEditProfile });
    const edit = screen.getByRole('button', {
      name: '編輯資料',
      hidden: true,
    });
    expect(edit).toBeDisabled();
    expect(edit).toHaveAttribute('tabIndex', '-1');
    fireEvent.click(edit);
    expect(onEditProfile).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(
        WELCOME_CARD_INTRO_DELAY_MS + WELCOME_CARD_FLIP_DURATION_MS + 100
      );
    });
    expect(edit).toBeEnabled();
    expect(edit).toHaveAttribute('tabIndex', '0');
    fireEvent.click(edit);
    expect(onEditProfile).toHaveBeenCalledTimes(1);
  });

  it('reverses when clicked again mid-flip and still settles back to 2D', () => {
    mockReducedMotion(false);
    renderCard({ playIntro: false });
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');

    const reverseAtMs = 300;
    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
    act(() => {
      vi.advanceTimersByTime(reverseAtMs);
    });
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    // Still turning (now back towards the front) inside the 3D context.
    expect(rotator.className).toContain('[transform-style:preserve-3d]');
    expect(rotator.className).toContain(
      '[transform:rotateY(0deg)_rotate(-1.5deg)_translateY(0px)]'
    );

    // Past the ORIGINAL fallback (armed at the first click): the reverse
    // restarted it, so the card must still be turning in 3D.
    act(() => {
      vi.advanceTimersByTime(WELCOME_CARD_FLIP_FALLBACK_MS - reverseAtMs + 100);
    });
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    // Past the fallback restarted at the reverse click: back to 2D.
    act(() => {
      vi.advanceTimersByTime(reverseAtMs);
    });
    expect(rotator.className).not.toContain('preserve-3d');
    expect(screen.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
  });

  it('ignores transitionend bubbling up from a child (e.g. 編輯資料 hover)', () => {
    mockReducedMotion(false);
    renderCard({ playIntro: false, onEditProfile: vi.fn() });
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');
    const edit = screen.getByRole('button', { name: '編輯資料' });

    fireEvent.click(flip);
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    fireEvent.transitionEnd(edit, { propertyName: 'background-color' });
    expect(rotator.className).toContain('[transform-style:preserve-3d]');

    fireEvent.transitionEnd(rotator, { propertyName: 'transform' });
    expect(rotator.className).not.toContain('preserve-3d');
  });

  it('jumps to the front and cancels the intro when reduced motion is switched on mid-intro', () => {
    const media = mockSwitchableReducedMotion();
    renderCard();
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');
    expect(flip).toHaveAttribute('aria-pressed', 'true');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    media.setReduce(true);
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
    expect(rotator.className).not.toContain('preserve-3d');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(rotator.className).not.toContain('preserve-3d');
  });

  it('drops out of a running 3D flip when reduced motion is switched on', () => {
    const media = mockSwitchableReducedMotion();
    renderCard({ playIntro: false });
    const flip = screen.getByTestId('mentor-welcome-flip-card');
    const rotator = screen.getByTestId('mentor-card-rotator');

    fireEvent.click(flip);
    expect(rotator.className).toContain('[transform-style:preserve-3d]');
    media.setReduce(true);
    expect(rotator.className).not.toContain('preserve-3d');
    expect(flip).toHaveAttribute('aria-pressed', 'true');
  });

  it('starts on the back face without an intro when defaultFlipped', () => {
    mockReducedMotion(false);
    renderCard({ defaultFlipped: true });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('mentor-welcome-flip-card')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('keeps the front visible under reduced motion while the intro is pending (pre-hydration guard)', () => {
    const c = getWelcomeFlipCardMotionClasses({
      phase: 'rest',
      isFlipped: true,
      introPending: true,
    });
    expect(c.front).toContain('motion-reduce:visible');
    expect(c.back).toContain('motion-reduce:invisible');
  });
});

describe('WelcomeFlipCard content (#1004)', () => {
  it('splits the role into a job title line and a muted "at company" line', () => {
    renderCard({ playIntro: false });
    const title = screen.getByText('Senior UX Designer');
    const company = screen.getByText('at CreativeUX');
    expect(title).not.toBe(company);
    expect(title.className).toContain('text-sm');
    expect(title.className).toContain('text-text-secondary');
    expect(company.className).toContain('text-xs');
    expect(company.className).toContain('text-text-tertiary');
  });

  it('shows the 「歡迎成為 / X-Talent 導師」 headline on the mentor back face (Jack 12/03, v76)', () => {
    renderCard({ playIntro: false });
    const back = screen.getByTestId('mentor-card-back');
    expect(back).toHaveTextContent('歡迎成為X-Talent 導師');
    expect(back).toHaveTextContent('X-Talent Mentor');
    expect(back).not.toHaveTextContent('WELCOME TO X-TALENT');
    expect(back).not.toHaveTextContent('很高興');
    expect(back).not.toHaveTextContent('讓經驗成為連結');
    // Same vertically centred layout as the mentee headline.
    const headline = within(back).getByText(/歡迎成為/);
    expect(headline.className).toContain('text-28');
    expect(headline.parentElement!.className).toContain('justify-center');
    expect(headline.parentElement!.className).toContain('flex-1');
    // Footer: role label + flip icon.
    const footer = within(back).getByText('X-Talent Mentor').parentElement!;
    expect(footer.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('shows the single 「歡迎成為 / X-Talent 學員」 headline on the mentee back face', () => {
    renderCard({ variant: 'mentee', playIntro: false });
    const back = screen.getByTestId('mentee-card-back');
    expect(back).toHaveTextContent('歡迎成為X-Talent 學員');
    expect(back).toHaveTextContent('X-Talent Mentee');
    expect(back).not.toHaveTextContent('WELCOME TO X-TALENT');
    expect(back).not.toHaveTextContent('很高興');
  });

  it('adds the decorative flip hint on both cards in the role colour', () => {
    const { unmount } = renderCard({ variant: 'mentee', playIntro: false });
    const menteeHint = screen.getByTestId('mentee-card-flip-hint');
    expect(menteeHint).toHaveAttribute('aria-hidden', 'true');
    expect(menteeHint.className).toContain('text-welcome-card-ink');
    unmount();
    renderCard({ variant: 'mentor', playIntro: false });
    const mentorHint = screen.getByTestId('mentor-card-flip-hint');
    expect(mentorHint).toHaveAttribute('aria-hidden', 'true');
    expect(mentorHint.className).toContain('text-welcome-card-mentor-ink');
    expect(mentorHint.className).toContain(
      'shadow-welcome-card-mentor-portrait'
    );
  });

  it("renders 編輯資料 as Bonny's full-width 44px / 16px-radius button (48px on small screens)", () => {
    renderCard({ playIntro: false, onEditProfile: vi.fn() });
    const edit = screen.getByRole('button', { name: '編輯資料' });
    expect(edit.className).toContain('w-full');
    expect(edit.className).toContain('h-11');
    expect(edit.className).toContain('rounded-2xl');
    expect(edit.className).toContain('max-[700px]:h-12');
    expect(edit.className).toContain('font-normal');
  });

  it('never shows the old 「點卡片翻面」 hint text, with or without 編輯資料', () => {
    const { unmount } = renderCard({ variant: 'mentee', playIntro: false });
    expect(screen.queryByText('點卡片翻面')).not.toBeInTheDocument();
    unmount();
    renderCard({ variant: 'mentee', playIntro: false, onEditProfile: vi.fn() });
    expect(screen.queryByText('點卡片翻面')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '編輯資料' })).toBeVisible();
  });
});

describe('WelcomeFlipCard role colours (Jack 12/03: mentor purple, mentee teal)', () => {
  it('paints the mentor card with the v76 purple tokens', () => {
    renderCard({ playIntro: false, onEditProfile: vi.fn() });
    const front = screen.getByTestId('mentor-card-front');
    expect(front.className).toContain('shadow-welcome-card-mentor');
    expect(screen.getByTestId('mentor-card-cover').className).toContain(
      'bg-welcome-card-mentor-cover'
    );
    const badge = screen.getByText('MENTOR');
    expect(badge.className).toContain('text-welcome-card-mentor-ink');
    expect(badge.className).toContain('bg-background-white/92');
    const edit = screen.getByRole('button', { name: '編輯資料' });
    expect(edit.className).toContain('text-welcome-card-mentor-ink');
    expect(edit.className).toContain('hover:bg-welcome-card-mentor-tint');

    const back = screen.getByTestId('mentor-card-back');
    expect(back.className).toContain('bg-welcome-card-mentor-back');
    expect(back.className).toContain('shadow-welcome-card-mentor');
    const orbit = screen.getByTestId('mentor-card-orbit');
    expect(orbit.className).toContain('border-welcome-card-mentor-orbit/32');
    expect(orbit.className).toContain('shadow-welcome-card-mentor-orbit');
    const footer = within(back).getByText('X-Talent Mentor').parentElement!;
    expect(footer.className).toContain('text-welcome-card-mentor-back-text');
    // v76 draws the card's keyboard focus in the mentor ink.
    expect(screen.getByTestId('mentor-welcome-flip-card').className).toContain(
      'focus-visible:ring-welcome-card-mentor-ink'
    );

    expect(document.body.innerHTML).not.toMatch(
      /bg-welcome-card-cover\b|bg-welcome-card-back\b|text-welcome-card-ink\b|text-brand-700/
    );
  });

  it('keeps the mentee card on the existing teal tokens', () => {
    renderCard({ variant: 'mentee', playIntro: false, onEditProfile: vi.fn() });
    const front = screen.getByTestId('mentee-card-front');
    expect(front.className).toMatch(/shadow-welcome-card(\s|$)/);
    expect(screen.getByTestId('mentee-card-cover').className).toContain(
      'bg-welcome-card-cover'
    );
    expect(screen.getByText('MENTEE').className).toContain(
      'text-welcome-card-ink'
    );
    const edit = screen.getByRole('button', { name: '編輯資料' });
    expect(edit.className).toContain('text-brand-700');
    expect(edit.className).toContain('hover:bg-welcome-card-tag-bg');
    const back = screen.getByTestId('mentee-card-back');
    expect(back.className).toContain('bg-welcome-card-back');
    expect(screen.getByTestId('mentee-card-orbit').className).toContain(
      'shadow-welcome-card-orbit'
    );
    expect(document.body.innerHTML).not.toContain('welcome-card-mentor');
  });
});

describe('WelcomeFlipCard fixed height (Bonny Q3)', () => {
  it('fixes both faces at 490px and keeps the footer outside the clipped content area', () => {
    for (const variant of ['mentor', 'mentee'] as const) {
      const { unmount } = renderCard({
        variant,
        playIntro: false,
        onEditProfile: vi.fn(),
      });
      const front = screen.getByTestId(`${variant}-card-front`);
      expect(front.className).toContain('h-[490px]');
      expect(front.className).not.toContain('min-h-[490px]');
      const content = screen.getByTestId(`${variant}-card-content`);
      expect(content.className).toContain('min-h-0');
      expect(content.className).toContain('overflow-hidden');
      const footer = screen.getByTestId(`${variant}-card-footer`);
      expect(footer.className).toContain('shrink-0');
      expect(footer).toContainElement(
        screen.getByRole('button', { name: '編輯資料' })
      );
      unmount();
    }
  });

  it('ends long names and role lines with an ellipsis instead of growing the card', () => {
    for (const variant of ['mentor', 'mentee'] as const) {
      const { unmount } = renderCard({
        variant,
        playIntro: false,
        name: '陳大明亞歷山大安東尼Christopher Wellington',
        jobTitle: 'Principal Staff Senior Software Engineer, Platform',
        company: 'A Very Long Company Name International Holdings',
      });
      expect(screen.getByRole('heading', { level: 2 }).className).toContain(
        'truncate'
      );
      expect(
        screen.getByText('Principal Staff Senior Software Engineer, Platform')
          .className
      ).toContain('truncate');
      expect(
        screen.getByText('at A Very Long Company Name International Holdings')
          .className
      ).toContain('truncate');
      unmount();
    }
  });
});

describe('WelcomeFlipCard focus rings (AI Review round 1)', () => {
  it('draws 編輯資料 focus in brand-700 (--ds-focus) on both roles', () => {
    for (const variant of ['mentor', 'mentee'] as const) {
      const { unmount } = renderCard({
        variant,
        playIntro: false,
        onEditProfile: vi.fn(),
      });
      const edit = screen.getByRole('button', { name: '編輯資料' });
      expect(edit.className).toContain('focus-visible:ring-brand-700');
      expect(edit.className).toContain('focus-visible:ring-offset-0');
      expect(edit.className).not.toContain('focus-visible:ring-ring');
      unmount();
    }
  });

  it('uses brand-700 for the mentee card ring and keeps the mentor card ring purple', () => {
    const { unmount } = renderCard({ variant: 'mentee', playIntro: false });
    const mentee = screen.getByTestId('mentee-welcome-flip-card');
    expect(mentee.className).toContain('focus-visible:ring-brand-700');
    expect(mentee.className).not.toContain('focus-visible:ring-ring');
    unmount();
    renderCard({ variant: 'mentor', playIntro: false });
    const mentor = screen.getByTestId('mentor-welcome-flip-card');
    expect(mentor.className).toContain(
      'focus-visible:ring-welcome-card-mentor-ink'
    );
    expect(mentor.className).not.toContain('focus-visible:ring-brand-700');
  });
});

describe('WelcomeFlipCard QA lows (cold-start QA)', () => {
  it('shows the full 「…」 on long role lines: truncate, not line-clamp', () => {
    renderCard({
      name: 'N',
      jobTitle: 'Title',
      company: 'Company',
      playIntro: false,
    });
    for (const text of ['Title', 'at Company', 'N']) {
      const el = screen.getByText(text);
      expect(el.className).toContain('truncate');
      expect(el.className).not.toContain('line-clamp');
      expect(el.className).not.toContain('overflow-wrap');
    }
  });

  it('untilts instantly on keyboard focus so the ring always matches the card', () => {
    const rest = getWelcomeFlipCardMotionClasses({
      phase: 'rest',
      isFlipped: false,
    }).rotator;
    expect(rest).toContain('motion-safe:group-has-[:focus-visible]:duration-0');
    // Reduced motion keeps its own flat, untransitioned pose.
    expect(rest).toContain('motion-reduce:[transform:none]');
  });

  it.each([
    ['mentor', '導師'],
    ['mentee', '學員'],
  ] as const)(
    'switches the %s flip label with the state and keeps aria-pressed',
    (variant, role) => {
      renderCard({ variant, playIntro: false });
      const flip = screen.getByTestId(`${variant}-welcome-flip-card`);
      expect(flip).toHaveAttribute('aria-label', `顯示${role}小卡背面`);
      expect(flip).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(flip);
      expect(flip).toHaveAttribute('aria-label', `顯示${role}小卡正面`);
      expect(flip).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(flip);
      expect(flip).toHaveAttribute('aria-label', `顯示${role}小卡背面`);
    }
  );
});

describe('WelcomeFlipCard analytics (#1055)', () => {
  it('tags the edit profile button without a role param', () => {
    renderCard({ onEditProfile: vi.fn() });

    const edit = screen.getByRole('button', { name: '編輯資料', hidden: true });
    expect(edit).toHaveAttribute(
      'data-analytics-click',
      'welcome_card_edit_profile'
    );
    expect(edit).toHaveAttribute('data-analytics-location', 'welcome_card');
    expect(edit).toHaveAttribute('data-analytics-feature', 'onboarding');
    expect(edit).not.toHaveAttribute('data-analytics-param-role');
  });
});
