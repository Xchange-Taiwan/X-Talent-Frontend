import { Camera, ImageIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { type RefObject, useRef, useState } from 'react';
import { Control, FieldValues, Path, useController } from 'react-hook-form';

import { useObjectUrl } from '@/hooks/useObjectUrl';
import {
  createCroppedAvatarFile,
  shouldUnoptimizeAvatarSrc,
} from '@/lib/avatar/avatarUrl';
import {
  FOCUS_RING_CLASSES,
  FOCUS_RING_NO_OFFSET_CLASSES,
} from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

// Lazy-load the crop modal — it pulls in react-avatar-editor and Radix UI components
// (~100kB+), which are only needed when the user actually opens the crop dialog.
const AvatarCropModal = dynamic(() => import('./avatar-crop-modal'), {
  ssr: false,
});

export type AvatarUploadAppearance = 'default' | 'compact' | 'onboarding';

/**
 * Everything that differs between the appearances, in one place. Compact
 * ones keep the column exactly the avatar size, so a field error below the
 * avatar can't widen it and push the title aside (#1005).
 */
const APPEARANCE_CLASSES = {
  default: {
    column: 'mb-10 flex flex-col items-center lg:items-start',
    avatar: 'size-36 border-2 lg:h-[150px] lg:w-[150px] ' + FOCUS_RING_CLASSES,
    border: 'border-avatar-border',
    hoverOverlay: true,
    badge: null,
    error: 'text-center lg:text-left',
  },
  compact: {
    column: 'relative flex w-16 flex-col items-start sm:w-[88px]',
    avatar:
      'size-16 border-2 shadow-xs sm:size-[88px] ' +
      FOCUS_RING_NO_OFFSET_CLASSES,
    border: 'border-avatar-border',
    hoverOverlay: true,
    badge: 'right-0 bottom-0 size-8 shadow-xs',
    error: 'w-max max-w-[260px] text-left',
  },
  onboarding: {
    column: 'relative flex w-16 flex-col items-start sm:w-[88px]',
    avatar:
      'size-16 border-[3px] shadow-editor-avatar sm:size-[88px] ' +
      FOCUS_RING_NO_OFFSET_CLASSES,
    border: 'border-background-white',
    // Prototype: the registration avatar has no hover change.
    hoverOverlay: false,
    badge: 'z-20 right-px bottom-px size-7 shadow-editor-avatar-camera',
    error: 'w-max max-w-[260px] text-left',
  },
} as const satisfies Record<
  AvatarUploadAppearance,
  {
    column: string;
    avatar: string;
    /** Ring colour; a field error swaps it for the error colour. */
    border: string;
    /** The dark camera overlay shown over the avatar on hover. */
    hoverOverlay: boolean;
    badge: string | null;
    error: string;
  }
>;

interface AvatarUploadProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  avatarUrl?: string;
  onFileChange?: (file: File) => void;
  /**
   * `default`: the large 144 / 150px avatar. `compact`: the 64 / 88px avatar
   * with a 32px camera badge (profile editor). `onboarding`: the registration
   * wizard look (Bonny 12/09 prototype, #1015), a 64 / 88px avatar with a 3px
   * white ring and the editor shadow and a 28px camera badge tucked 1px
   * inside the corner.
   */
  appearance?: AvatarUploadAppearance;
  /** Render the field error under the avatar (default `true`). */
  showError?: boolean;
  /**
   * Ref to the hidden file input, so a button outside the avatar (the mentor
   * wizard's 上傳照片) can open the same file picker.
   */
  inputRef?: RefObject<HTMLInputElement>;
}

const AvatarUpload = <T extends FieldValues>({
  control,
  name,
  avatarUrl,
  onFileChange,
  appearance = 'default',
  showError = true,
  inputRef,
}: AvatarUploadProps<T>) => {
  const compact = appearance !== 'default';
  const classes = APPEARANCE_CLASSES[appearance];
  const { field, fieldState } = useController({ control, name });
  const errorMessage = fieldState.error?.message;

  const ownInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = inputRef ?? ownInputRef;
  const currentFile =
    typeof File !== 'undefined' && (field.value as unknown) instanceof File
      ? (field.value as unknown as File)
      : undefined;
  const blobPreviewUrl = useObjectUrl(currentFile);
  const imagePreviewUrl = blobPreviewUrl ?? avatarUrl;

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [open, setOpen] = useState(false);

  const handleClose = () => setOpen(false);

  const handleUploadAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      setSelectedImage(file);
      setOpen(true);
    }
  };

  const handleSaveImage = (croppedImageBlob: Blob) => {
    if (croppedImageBlob) {
      const croppedFile = createCroppedAvatarFile(croppedImageBlob);
      field.onChange(croppedFile);
      setSelectedImage(croppedFile);
      onFileChange?.(croppedFile);
    }
  };

  return (
    <div className={classes.column}>
      <div className="relative inline-block">
        <div
          className={cn(
            'group bg-avatar-background relative flex cursor-pointer items-center justify-center overflow-hidden rounded-full',
            classes.avatar,
            errorMessage ? 'border-status-error-default' : classes.border
          )}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          role="button"
          aria-label="點擊上傳或更換頭像"
          tabIndex={0}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
            onChange={handleUploadAvatar}
            onClick={(e) => e.stopPropagation()}
          />

          {/* Hover show upload icon */}
          {classes.hoverOverlay && (
            <div className="bg-avatar-overlay absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-75">
              <Camera size={compact ? 22 : 50} className="text-avatar-border" />
            </div>
          )}

          {imagePreviewUrl ? (
            <Image
              src={imagePreviewUrl}
              alt="Avatar Preview"
              width={compact ? 88 : 150}
              height={compact ? 88 : 150}
              sizes={compact ? '88px' : '150px'}
              unoptimized={shouldUnoptimizeAvatarSrc(imagePreviewUrl)}
              className="size-full rounded-full object-cover"
              priority
            />
          ) : (
            // Show default avatar if no image is selected
            <ImageIcon
              size={compact ? 28 : 50}
              className="text-avatar-border"
            />
          )}
        </div>
        {classes.badge && (
          <span
            aria-hidden="true"
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              'border-background-border bg-background-white text-text-secondary hover:text-text-primary absolute grid cursor-pointer place-items-center rounded-full border transition-colors',
              classes.badge
            )}
          >
            <Camera className="size-4" />
          </span>
        )}
      </div>
      {showError && errorMessage && (
        <p
          className={cn(
            'text-status-error-default mt-2 text-sm font-medium',
            classes.error
          )}
        >
          {errorMessage}
        </p>
      )}

      {/* Rendered outside the trigger div — nesting it inside would let clicks
          inside the modal (e.g. releasing a drag on the editor canvas) bubble
          through the React tree to the trigger's onClick and reopen the file
          picker, even though the modal itself portals elsewhere in the DOM. */}
      {open && (
        <AvatarCropModal
          file={selectedImage}
          isOpen={open}
          onClose={handleClose}
          onSave={handleSaveImage}
        />
      )}
    </div>
  );
};

export default AvatarUpload;
