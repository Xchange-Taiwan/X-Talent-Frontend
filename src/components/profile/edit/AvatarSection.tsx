'use client';

import { Camera } from 'lucide-react';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import React, { type ReactNode, useId, useRef, useState } from 'react';
import {
  Control,
  FieldValues,
  Path,
  useFormState,
  useWatch,
} from 'react-hook-form';

import AvatarUpload from '@/components/ui/avatar-upload';
import { Button } from '@/components/ui/button';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import {
  resolveAvatarDisplayUrl,
  shouldUnoptimizeAvatarSrc,
  withAvatarVersion,
} from '@/lib/avatar/avatarUrl';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

import { MenteeAvatarDialog } from './MenteeAvatarDialog';
import { Section } from './Section';

function MenteeAvatarTriggerButton({
  src,
  userName,
  onClick,
}: {
  src: string;
  userName?: string;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
}) {
  return (
    <button
      type="button"
      aria-label="點擊編輯頭像"
      onClick={onClick}
      className={cn(
        FOCUS_RING_NO_OFFSET_CLASSES,
        'group border-background-white shadow-editor-avatar relative block size-16 shrink-0 cursor-pointer overflow-hidden rounded-full border-[3px] sm:size-[88px]'
      )}
    >
      <Image
        src={src}
        alt={userName ? `${userName} 的個人頭像` : '個人頭像'}
        fill
        sizes="88px"
        loading="eager"
        unoptimized={shouldUnoptimizeAvatarSrc(src)}
        className="object-cover"
      />
      <span className="bg-avatar-overlay text-background-white absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-75">
        <Camera className="size-6" aria-hidden="true" />
      </span>
    </button>
  );
}

/**
 * Compact avatar column: exactly the avatar size (64 / 88px), so an error
 * message below the avatar can't widen it and shift the fields beside it
 * (#1005). The 2px focus-ring gutter inside uses `p-0.5 -m-0.5` so it does
 * not move the avatar either.
 */
const COMPACT_COLUMN_CLASSES = 'w-16 shrink-0 sm:w-[88px]';
const MENTOR_COMPACT_COLUMN_CLASSES =
  '-m-0.5 w-[68px] shrink-0 p-0.5 sm:w-[92px]';

function readFieldErrorMessage(
  errors: Record<string, { message?: unknown } | undefined>,
  name: string
): string | undefined {
  const message = errors[name]?.message;
  return typeof message === 'string' && message.length > 0
    ? message
    : undefined;
}

/**
 * The avatar field error (#981 upload failures, Mentor real-photo rule) as a
 * standalone alert. The profile editor renders it as its own full-width row
 * under the avatar + name row (with `inlineError={false}` on AvatarSection),
 * so it never overlaps the name input at 390px (#1007).
 */
export function AvatarFieldError<T extends FieldValues>({
  control,
  name,
  className,
}: {
  control: Control<T>;
  name: Path<T>;
  className?: string;
}) {
  const { errors } = useFormState({ control, name });
  const message = readFieldErrorMessage(
    errors as Record<string, { message?: unknown } | undefined>,
    String(name)
  );
  if (!message) return null;
  return (
    <p
      role="alert"
      data-testid="mentee-avatar-error"
      className={cn('text-status-error-default text-sm font-medium', className)}
    >
      {message}
    </p>
  );
}

interface AvatarSectionProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  avatarUrlField?: Path<T>;
  onFileChange?: (file: File) => void;
  onSelectPresetAvatar?: (presetUrl: string) => void;
  userName?: string;
  isMentor?: boolean;
  /**
   * `onboarding` is the registration wizard look (Bonny 12/09 prototype,
   * #1015). Mentee: a card-style trigger (avatar, 個人頭像, an outlined
   * 編輯頭像 pill and the `hint`) that opens the preset / upload dialog.
   * Mentor: the compact avatar with the prototype's ring and camera badge.
   * The profile editor keeps `compact` / `default`.
   */
  variant?: 'default' | 'card' | 'compact' | 'onboarding';
  /** Mentee `onboarding` only: the small line under the 編輯頭像 pill. */
  hint?: ReactNode;
  id?: string;
  /**
   * Render the field error next to the avatar (default). Pass `false` when
   * the page renders `AvatarFieldError` itself, as the profile editor does.
   */
  inlineError?: boolean;
}

export const AvatarSection = <T extends FieldValues>({
  control,
  name,
  avatarUrlField,
  onFileChange,
  onSelectPresetAvatar,
  userName,
  isMentor,
  variant = 'default',
  hint,
  id,
  inlineError = true,
}: AvatarSectionProps<T>) => {
  const hintId = useId();
  const { data: session } = useSession();
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  // The button that opened the mentee dialog; focus returns to it on close.
  const dialogOpenerRef = useRef<HTMLElement | null>(null);

  const resolvedAvatarField = avatarUrlField ?? ('avatar' as Path<T>);
  const watchedAvatar = useWatch({
    control,
    name: resolvedAvatarField,
  });
  const watchedFile = useWatch({
    control,
    name,
  });
  const { dirtyFields } = useFormState({
    control,
    name: resolvedAvatarField,
  });
  // #981: avatar upload failures surface as a field error on `name`
  // (see avatarUploadFailure.ts). The Mentor branch renders it through
  // AvatarUpload; the Mentee branch must render it here, otherwise the
  // failure is silent now that the generic toast is suppressed.
  const menteeError = inlineError ? (
    <AvatarFieldError
      control={control}
      name={name}
      // Compact: overflow to the right of the fixed-width avatar column
      // instead of widening it (#1005, mentor wizard step 2).
      className={
        variant === 'compact'
          ? 'w-max max-w-[260px]'
          : variant === 'onboarding'
            ? 'text-xs'
            : undefined
      }
    />
  ) : null;

  const isAvatarDirty = Boolean(
    (dirtyFields as Record<string, unknown>)[String(resolvedAvatarField)]
  );
  const rawAvatarUrl =
    typeof watchedAvatar === 'string' &&
    (watchedAvatar.length > 0 || isAvatarDirty)
      ? resolveAvatarDisplayUrl(watchedAvatar)
      : resolveAvatarDisplayUrl(session?.user?.avatar ?? '');
  const avatarUrl = rawAvatarUrl
    ? withAvatarVersion(rawAvatarUrl, session?.user?.avatarUpdatedAt, 'cb')
    : '';

  const currentFile =
    typeof File !== 'undefined' && (watchedFile as unknown) instanceof File
      ? (watchedFile as unknown as File)
      : undefined;

  const customFilePreviewUrl = useObjectUrl(currentFile);
  const effectiveDisplayUrl =
    customFilePreviewUrl ??
    (avatarUrl || resolveAvatarDisplayUrl(undefined, !isMentor));

  if (!isMentor && onSelectPresetAvatar) {
    const openDialog = (event: React.MouseEvent<HTMLElement>) => {
      // currentTarget, not document.activeElement: Safari does not focus a
      // clicked button, and the dialog is opened without a DialogTrigger.
      dialogOpenerRef.current = event.currentTarget;
      setPresetDialogOpen(true);
    };

    return (
      <>
        {variant === 'onboarding' ? (
          <div id={id} className="flex flex-col gap-2">
            {/*
              The whole block is one button (prototype): the avatar, the label,
              the outlined 編輯頭像 pill and the hint all open the dialog. The
              p-1 / -m-1 gutter keeps the 2px focus ring inside the card.
            */}
            <button
              type="button"
              aria-label="編輯頭像"
              aria-haspopup="dialog"
              aria-describedby={hint ? hintId : undefined}
              data-testid="onboarding-avatar-trigger"
              onClick={openDialog}
              className={cn(
                FOCUS_RING_NO_OFFSET_CLASSES,
                '-m-1 grid w-fit cursor-pointer grid-cols-[auto_1fr] items-center gap-[13px] rounded-2xl p-1 text-left sm:gap-[22px]'
              )}
            >
              <span
                data-testid="onboarding-avatar-image"
                className="border-background-white shadow-onboarding-card relative block size-[76px] shrink-0 overflow-hidden rounded-full border-[3px] sm:size-[92px]"
              >
                <Image
                  src={effectiveDisplayUrl}
                  alt={userName ? `${userName} 的個人頭像` : '個人頭像'}
                  fill
                  sizes="92px"
                  loading="eager"
                  unoptimized={shouldUnoptimizeAvatarSrc(effectiveDisplayUrl)}
                  className="object-cover"
                />
              </span>
              <span className="flex flex-col items-start gap-[11px]">
                <strong className="text-text-primary text-sm font-medium">
                  個人頭像
                </strong>
                <span
                  data-testid="onboarding-avatar-pill"
                  className="border-brand-600 bg-background-white text-brand-700 inline-flex h-11 items-center gap-2 rounded-2xl border px-5 text-sm font-normal"
                >
                  <Camera className="size-4" aria-hidden="true" />
                  編輯頭像
                </span>
                {hint && (
                  <span
                    id={hintId}
                    className="text-text-tertiary text-13 leading-relaxed"
                  >
                    {hint}
                  </span>
                )}
              </span>
            </button>
            {menteeError}
          </div>
        ) : variant === 'compact' ? (
          <div
            id={id}
            className={cn(COMPACT_COLUMN_CLASSES, 'flex flex-col gap-2')}
          >
            <div className="relative -m-0.5 inline-block p-0.5">
              <MenteeAvatarTriggerButton
                src={effectiveDisplayUrl}
                userName={userName}
                onClick={openDialog}
              />
              <button
                type="button"
                aria-label="編輯頭像"
                onClick={openDialog}
                className={cn(
                  FOCUS_RING_NO_OFFSET_CLASSES,
                  'border-background-border bg-background-white text-text-secondary hover:text-text-primary shadow-editor-avatar-camera absolute right-0.5 bottom-0.5 grid size-7 cursor-pointer place-items-center rounded-full border transition-colors'
                )}
              >
                <Camera className="size-4" aria-hidden="true" />
              </button>
            </div>
            {menteeError}
          </div>
        ) : (
          <Section id={id} title="個人頭像" required={false} variant={variant}>
            <div className="-m-0.5 flex items-center gap-4 p-0.5">
              <MenteeAvatarTriggerButton
                src={effectiveDisplayUrl}
                userName={userName}
                onClick={openDialog}
              />
              <div className="flex flex-col items-start gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full px-4"
                  onClick={openDialog}
                >
                  編輯頭像
                </Button>
                <p className="text-text-tertiary text-xs">
                  可選擇預設插畫頭像或自行上傳照片
                </p>
                {menteeError}
              </div>
            </div>
          </Section>
        )}

        <MenteeAvatarDialog
          open={presetDialogOpen}
          onOpenChange={setPresetDialogOpen}
          returnFocusRef={dialogOpenerRef}
          currentAvatarUrl={avatarUrl}
          currentAvatarFile={currentFile}
          userName={userName}
          onSavePreset={(presetUrl) => {
            onSelectPresetAvatar(presetUrl);
          }}
          onSaveCustomFile={(file) => {
            onFileChange?.(file);
          }}
        />
      </>
    );
  }

  if (variant === 'compact' || variant === 'onboarding') {
    return (
      <div id={id} className={MENTOR_COMPACT_COLUMN_CLASSES}>
        <AvatarUpload
          control={control}
          name={name}
          avatarUrl={
            customFilePreviewUrl ??
            (avatarUrl || resolveAvatarDisplayUrl(undefined, true))
          }
          onFileChange={onFileChange}
          compact
          onboarding={variant === 'onboarding'}
          showError={inlineError}
        />
      </div>
    );
  }

  return (
    <Section id={id} title="個人頭像" required={isMentor} variant={variant}>
      <div className="flex flex-col items-start gap-3">
        <AvatarUpload
          control={control}
          name={name}
          avatarUrl={customFilePreviewUrl ?? avatarUrl}
          onFileChange={onFileChange}
        />
      </div>
    </Section>
  );
};
