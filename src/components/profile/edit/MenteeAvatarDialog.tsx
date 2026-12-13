'use client';

import { Camera, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContentFrame,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import {
  createCroppedAvatarFile,
  isPresetAvatarUrl,
  PRESET_AVATAR_URLS,
  resolveAvatarDisplayUrl,
} from '@/lib/avatar/avatarUrl';
import {
  FOCUS_RING_CLASSES,
  FOCUS_RING_NO_OFFSET_CLASSES,
} from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';
import { validateAvatarFile } from '@/schemas/profileSchema';

const AvatarCropModal = dynamic(
  () => import('@/components/ui/avatar-crop-modal'),
  { ssr: false }
);

type AvatarDraft =
  | { kind: 'unchanged' }
  | { kind: 'preset'; url: string }
  | { kind: 'file'; file: File };

/**
 * 取消 / 儲存頭像: 44px touch targets on mobile (Design Hub 390), the
 * default 40px from `sm` (#1007).
 */
const FOOTER_BUTTON_CLASSES = 'h-11 sm:h-10';

type MenteeAvatarDialogAppearance = 'default' | 'onboarding';

/**
 * Everything that differs between the profile editor (`default`) and the
 * registration wizard (`onboarding`, Bonny prototype, #1015) in one place.
 * Structure that only exists in one of them (the 上傳照片 button) stays a
 * conditional in the markup.
 */
const APPEARANCE_CLASSES = {
  default: {
    frame: '',
    title: 'font-bold',
    // 88px on mobile (Design Hub 390), 112px from sm.
    preview: 'size-[88px] sm:size-[112px]',
    previewWrapper: '',
    overlay:
      'bg-avatar-overlay group-hover:opacity-75 group-focus-visible:opacity-75',
    presetSelected: 'bg-brand-100/40',
    presetHover: 'hover:bg-background-bottom',
    cancel: FOOTER_BUTTON_CLASSES,
    save: FOOTER_BUTTON_CLASSES,
    // A 16x44 touch target centred on the 28px title (both centres 38px
    // below the dialog top, Design Hub #1007); 16x16 from sm.
    close: cn('top-4 right-4 h-11 w-4 sm:h-4', FOCUS_RING_CLASSES),
  },
  onboarding: {
    // A softer, larger shadow than the shared shadow-lg.
    frame: 'shadow-onboarding-dialog',
    title: 'font-medium',
    // 112px at every width.
    preview: 'size-[112px]',
    // Centres the 112px preview over the wider 上傳照片 button below it.
    previewWrapper: 'flex flex-col items-center',
    // The 160ms fade of the prototype's .xt-image-edit-affordance: a 44%
    // dark scrim on hover or keyboard focus.
    overlay:
      'bg-avatar-scrim/[0.44] group-hover:opacity-100 group-focus-visible:opacity-100',
    presetSelected: 'bg-brand-50',
    presetHover: 'hover:bg-brand-50',
    // Brand outline, 76px minimum width, brand-50 fill on hover with the
    // text staying brand-700.
    cancel:
      'h-11 border-brand-600 text-brand-700 hover:bg-brand-50 hover:text-brand-700 min-w-[76px] font-normal',
    save: 'h-11',
    // Prototype: a 16x16 icon at top-4 / right-4 (centre 24px from the top and
    // right edges, 25px counting the dialog border). Mobile keeps a 44x44 round
    // touch target around it (3px + 22px = 25px from the padding edge, 1px
    // inside the prototype's centre). The 2px ring has no offset and the
    // target is round, so the ring sits 1px inside the dialog edge and is not
    // cut by its 16px rounded corner (overflow clips children). From sm it is
    // the 16x16 icon with the shared ring.
    close: cn(
      'top-[3px] right-[3px] h-11 w-11 rounded-full sm:top-4 sm:right-4 sm:h-4 sm:w-4 sm:rounded-sm',
      FOCUS_RING_NO_OFFSET_CLASSES,
      'sm:focus-visible:ring-offset-2'
    ),
  },
} as const satisfies Record<
  MenteeAvatarDialogAppearance,
  Record<
    | 'frame'
    | 'title'
    | 'preview'
    | 'previewWrapper'
    | 'overlay'
    | 'presetSelected'
    | 'presetHover'
    | 'cancel'
    | 'save'
    | 'close',
    string
  >
>;

export interface MenteeAvatarDialogProps {
  /**
   * `onboarding` is the registration wizard look (Bonny 12/09 prototype,
   * #1015): a visible 上傳照片 button under the preview (the preview itself
   * only shows its camera on hover, so touch users could not find upload),
   * 44px footer buttons and a teal 取消. The profile editor keeps `default`.
   */
  appearance?: MenteeAvatarDialogAppearance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Element to focus when the dialog closes (Esc, 取消, 儲存頭像, ✕): the
   * button that opened it. The dialog is opened without a DialogTrigger,
   * so Radix has nothing to return focus to and it would drop to <body>.
   */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  currentAvatarUrl?: string;
  currentAvatarFile?: File;
  userName?: string;
  onSavePreset: (presetUrl: string) => void;
  onSaveCustomFile: (file: File) => void;
}

export function MenteeAvatarDialog({
  appearance = 'default',
  open,
  onOpenChange,
  returnFocusRef,
  currentAvatarUrl = '',
  currentAvatarFile,
  userName,
  onSavePreset,
  onSaveCustomFile,
}: MenteeAvatarDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState<AvatarDraft>({ kind: 'unchanged' });
  const [rawSelectedFile, setRawSelectedFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const isOnboarding = appearance === 'onboarding';
  const classes = APPEARANCE_CLASSES[appearance];

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft({ kind: 'unchanged' });
      setRawSelectedFile(null);
      setCropOpen(false);
      setFileError(null);
    }
    wasOpenRef.current = open;
  }, [open]);

  const activeFile = useMemo(() => {
    if (draft.kind === 'file') return draft.file;
    if (draft.kind === 'unchanged' && currentAvatarFile) {
      return currentAvatarFile;
    }
    return undefined;
  }, [currentAvatarFile, draft]);

  const filePreviewUrl = useObjectUrl(activeFile);

  const selectedPresetUrl = useMemo(() => {
    if (draft.kind === 'preset') return draft.url;
    if (draft.kind === 'file') return null;
    if (currentAvatarFile) return null;
    const normalized = resolveAvatarDisplayUrl(currentAvatarUrl, false);
    return isPresetAvatarUrl(normalized) ? normalized : null;
  }, [currentAvatarFile, currentAvatarUrl, draft]);

  const previewSrc = useMemo(() => {
    if (filePreviewUrl) return filePreviewUrl;
    if (draft.kind === 'preset') return draft.url;
    const normalized = resolveAvatarDisplayUrl(currentAvatarUrl, true);
    return normalized || DefaultAvatarImgUrl;
  }, [currentAvatarUrl, draft, filePreviewUrl]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateAvatarFile(file);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError(null);
    setRawSelectedFile(file);
    setCropOpen(true);
  };

  const handleCropSave = (croppedBlob: Blob) => {
    const croppedFile = createCroppedAvatarFile(croppedBlob);
    const err = validateAvatarFile(croppedFile);
    if (err) {
      setFileError(err);
      setCropOpen(false);
      return;
    }
    setFileError(null);
    setDraft({ kind: 'file', file: croppedFile });
    setCropOpen(false);
  };

  const handleConfirmSave = () => {
    if (draft.kind === 'preset') {
      onSavePreset(draft.url);
    } else if (draft.kind === 'file') {
      onSaveCustomFile(draft.file);
    }
    onOpenChange(false);
  };

  return (
    <>
      <Dialog
        open={open && !cropOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && cropOpen) return;
          onOpenChange(nextOpen);
        }}
      >
        <DialogPortal>
          <DialogOverlay />
          <DialogContentFrame
            className={cn(
              'animate-in fade-in-0 zoom-in-95 w-[calc(100%-32px)] max-w-[432px] gap-4 rounded-2xl p-6 duration-200 sm:rounded-2xl',
              classes.frame
            )}
            onOpenAutoFocus={(event) => {
              // #1007: start on the title, not the avatar preview, so the
              // preview's focus overlay doesn't cover the current avatar.
              event.preventDefault();
              titleRef.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              // Opening the crop modal also closes this dialog; that modal
              // takes focus itself and this dialog reopens afterwards.
              if (cropOpen) return;
              const opener = returnFocusRef?.current;
              if (opener?.isConnected) opener.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle
                ref={titleRef}
                tabIndex={-1}
                className={cn(
                  'text-xl leading-7 focus:outline-none',
                  classes.title
                )}
              >
                編輯頭像
              </DialogTitle>
            </DialogHeader>
            {/* Outside the header: sr-only, so it must not add the header's
              space-y gap above the avatar (#1007). */}
            <DialogDescription className="sr-only">
              選擇預設頭像或上傳照片
            </DialogDescription>

            <div className="grid gap-6 pt-2">
              <div
                className={cn('justify-self-center', classes.previewWrapper)}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  aria-label="選擇個人照片"
                  onChange={handleFileInputChange}
                />
                <button
                  type="button"
                  aria-label="編輯個人頭像"
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'group border-background-white bg-avatar-preview-background shadow-avatar-preview relative block cursor-pointer rounded-full border-4',
                    classes.preview,
                    FOCUS_RING_NO_OFFSET_CLASSES
                  )}
                >
                  <span className="relative block size-full overflow-hidden rounded-full">
                    <Image
                      src={previewSrc}
                      alt={userName ? `${userName} 的頭像預覽` : '預設個人頭像'}
                      width={112}
                      height={112}
                      sizes="112px"
                      loading="eager"
                      unoptimized={typeof previewSrc === 'string'}
                      className="size-full object-cover"
                    />
                    <span
                      data-testid="avatar-preview-overlay"
                      className={cn(
                        'text-background-white absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-150 motion-reduce:transition-none',
                        classes.overlay
                      )}
                    >
                      <Camera className="size-7" aria-hidden="true" />
                    </span>
                  </span>
                </button>
                {isOnboarding && (
                  <div className="mt-3 flex justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      data-testid="avatar-dialog-upload"
                      className="h-11 gap-2 rounded-2xl px-5 text-sm font-normal"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Camera className="size-4" aria-hidden="true" />
                      上傳照片
                    </Button>
                  </div>
                )}
                {fileError && (
                  <p
                    role="alert"
                    className="text-status-error-default mt-2 text-center text-xs font-medium"
                  >
                    {fileError}
                  </p>
                )}
              </div>

              <div
                role="group"
                aria-label="預設頭像"
                className="-m-1 mx-auto grid grid-cols-[repeat(3,56px)] justify-center gap-4 p-1"
              >
                {PRESET_AVATAR_URLS.map((presetUrl, index) => {
                  const label = `預設頭像 ${index + 1}`;
                  const isSelected = selectedPresetUrl === presetUrl;
                  return (
                    <button
                      key={presetUrl}
                      type="button"
                      aria-label={label}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setDraft({ kind: 'preset', url: presetUrl })
                      }
                      className={cn(
                        'size-14 cursor-pointer rounded-full border-2 p-[3px] transition-colors',
                        isSelected
                          ? cn('border-brand-700', classes.presetSelected)
                          : cn(
                              'focus-visible:border-ring border-transparent',
                              classes.presetHover
                            ),
                        FOCUS_RING_NO_OFFSET_CLASSES
                      )}
                    >
                      <Image
                        src={presetUrl}
                        alt=""
                        width={48}
                        height={48}
                        sizes="48px"
                        loading="eager"
                        unoptimized
                        className="size-full rounded-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="gap-3 pt-2 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className={classes.cancel}
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button
                type="button"
                variant="default"
                className={classes.save}
                onClick={handleConfirmSave}
              >
                儲存頭像
              </Button>
            </DialogFooter>
            {/* The shared DialogContent close button with a 44px touch target
              on mobile (see APPEARANCE_CLASSES.close for the two looks). */}
            <DialogClose
              className={cn(
                'ring-offset-background-white data-[state=open]:bg-background-bottom data-[state=open]:text-text-tertiary absolute flex items-center justify-center rounded-sm opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none',
                classes.close
              )}
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">關閉</span>
            </DialogClose>
          </DialogContentFrame>
        </DialogPortal>
      </Dialog>

      {cropOpen && (
        <AvatarCropModal
          file={rawSelectedFile}
          isOpen={cropOpen}
          onClose={() => setCropOpen(false)}
          onSave={handleCropSave}
        />
      )}
    </>
  );
}
