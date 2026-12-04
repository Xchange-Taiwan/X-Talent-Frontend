import { FOCUS_RING_STRONG_COLOR_CLASSES } from '@/lib/ui/focusRing';

export type WelcomeFlipCardVariant = 'mentor' | 'mentee';

/** Colour classes of one role (Jack 12/03: mentor purple v76, mentee teal). */
export interface WelcomeCardTheme {
  faceShadow: string;
  portraitShadow: string;
  cover: string;
  badge: string;
  /** Cover flip hint. */
  ink: string;
  /** 編輯資料 text and hover fill. */
  edit: string;
  tag: string;
  back: string;
  orbit: string;
  backText: string;
  /**
   * Card keyboard focus ring colour: mentor purple (v76), mentee brand-700
   * (`--ds-focus`), both drawn as one no-offset ring.
   */
  cardFocusRing: string;
}

export const WELCOME_CARD_THEMES: Readonly<
  Record<WelcomeFlipCardVariant, WelcomeCardTheme>
> = {
  mentor: {
    faceShadow: 'shadow-welcome-card-mentor',
    portraitShadow: 'shadow-welcome-card-mentor-portrait',
    cover: 'bg-welcome-card-mentor-cover',
    badge: 'bg-background-white/92 text-welcome-card-mentor-ink',
    ink: 'text-welcome-card-mentor-ink',
    edit: 'text-welcome-card-mentor-ink hover:bg-welcome-card-mentor-tint',
    tag: 'bg-welcome-card-mentor-tint text-welcome-card-mentor-ink',
    back: 'bg-welcome-card-mentor-back',
    orbit:
      'border-welcome-card-mentor-orbit/32 shadow-welcome-card-mentor-orbit',
    backText: 'text-welcome-card-mentor-back-text',
    cardFocusRing: 'focus-visible:ring-welcome-card-mentor-ink',
  },
  mentee: {
    faceShadow: 'shadow-welcome-card',
    portraitShadow: 'shadow-welcome-card-portrait',
    cover: 'bg-welcome-card-cover',
    badge: 'bg-background-white/79 text-welcome-card-ink',
    ink: 'text-welcome-card-ink',
    edit: 'text-brand-700 hover:bg-welcome-card-tag-bg',
    tag: 'bg-welcome-card-tag-bg text-welcome-card-tag-text',
    back: 'bg-welcome-card-back',
    orbit: 'border-welcome-card-orbit/26 shadow-welcome-card-orbit',
    backText: 'text-welcome-card-back-text',
    cardFocusRing: FOCUS_RING_STRONG_COLOR_CLASSES,
  },
};
