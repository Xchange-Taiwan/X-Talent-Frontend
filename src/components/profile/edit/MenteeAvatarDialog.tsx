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

export interface MenteeAvatarDialogProps {
  /**
   * `onboarding` is the registration wizard look (Bonny 12/09 prototype,
   * #1015): a visible 上傳照片 button under the preview (the preview itself
   * only shows its camera on hover, so touch users could not find upload),
   * 44px footer buttons and a teal 取消. The profile editor keeps `default`.
   */
  appearance?: 'default' | 'onboarding';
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
              // Prototype: a softer, larger shadow than the shared shadow-lg.
              isOnboarding && 'shadow-onboarding-dialog'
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
                  // Prototype: weight 500 in the registration wizard.
                  isOnboarding ? 'font-medium' : 'font-bold'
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
              <div className="justify-self-center">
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
                    // Profile editor: 88px on mobile (Design Hub 390), 112px from
                    // sm. Onboarding: 112px at every width (Bonny prototype, #1015).
                    isOnboarding
                      ? 'size-[112px]'
                      : 'size-[88px] sm:size-[112px]',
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
                        'bg-avatar-overlay text-background-white absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-150 group-focus-visible:opacity-75 motion-reduce:transition-none',
                        // Onboarding has the visible 上傳照片 button, so the dark
                        // camera overlay shows on keyboard focus only (prototype).
                        !isOnboarding && 'group-hover:opacity-75'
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
                          ? cn(
                              'border-brand-700',
                              isOnboarding ? 'bg-brand-50' : 'bg-brand-100/40'
                            )
                          : cn(
                              'focus-visible:border-ring border-transparent',
                              // Prototype: brand-50 hover instead of grey.
                              isOnboarding
                                ? 'hover:bg-brand-50'
                                : 'hover:bg-background-bottom'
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
                className={cn(
                  isOnboarding ? 'h-11' : FOOTER_BUTTON_CLASSES,
                  // Prototype: brand outline, 76px minimum width, brand-50
                  // fill on hover with the text staying brand-700 (#1015).
                  isOnboarding &&
                    'border-brand-600 text-brand-700 hover:bg-brand-50 hover:text-brand-700 min-w-[76px] font-normal'
                )}
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button
                type="button"
                variant="default"
                className={isOnboarding ? 'h-11' : FOOTER_BUTTON_CLASSES}
                onClick={handleConfirmSave}
              >
                儲存頭像
              </Button>
            </DialogFooter>
            {/* The shared DialogContent close button, but 16x44 on mobile:
              a 44px touch target centred on the 28px title, as in the
              Design Hub (both centres 38px below the top). 16x16 from sm,
              exactly as before. */}
            <DialogClose
              className={cn(
                'ring-offset-background-white data-[state=open]:bg-background-bottom data-[state=open]:text-text-tertiary absolute top-4 right-4 flex h-11 w-4 items-center justify-center rounded-sm opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none sm:h-4',
                FOCUS_RING_CLASSES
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
