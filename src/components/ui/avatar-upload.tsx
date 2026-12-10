import { Camera, ImageIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState } from 'react';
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

// Lazy-load the crop modal — it pulls in react-avatar-editor and Radix UI components
// (~100kB+), which are only needed when the user actually opens the crop dialog.
const AvatarCropModal = dynamic(() => import('./avatar-crop-modal'), {
  ssr: false,
});

interface AvatarUploadProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  avatarUrl?: string;
  onFileChange?: (file: File) => void;
  compact?: boolean;
  /**
   * Onboarding wizard look (Bonny 12/09 prototype, #1015): a 3px white ring
   * with the editor shadow instead of the grey 2px border, and a 28px camera
   * badge tucked 1px inside the corner. Only meaningful together with
   * `compact`; the profile editor keeps the default look.
   */
  onboarding?: boolean;
  /** Render the field error under the avatar (default `true`). */
  showError?: boolean;
}

const AvatarUpload = <T extends FieldValues>({
  control,
  name,
  avatarUrl,
  onFileChange,
  compact = false,
  onboarding = false,
  showError = true,
}: AvatarUploadProps<T>) => {
  const { field, fieldState } = useController({ control, name });
  const errorMessage = fieldState.error?.message;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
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
    <div
      className={
        // Compact: the column is exactly the avatar size, so a field error
        // below it can't widen the column and push the title aside (#1005).
        compact
          ? 'relative flex w-16 flex-col items-start sm:w-[88px]'
          : 'mb-10 flex flex-col items-center lg:items-start'
      }
    >
      <div className="relative inline-block">
        <div
          className={`group bg-avatar-background relative flex cursor-pointer items-center justify-center overflow-hidden rounded-full ${
            compact && onboarding ? 'border-[3px]' : 'border-2'
          } ${
            compact
              ? `size-16 sm:size-[88px] ${
                  onboarding ? 'shadow-editor-avatar' : 'shadow-xs'
                }`
              : 'size-36 lg:h-[150px] lg:w-[150px]'
          } ${
            errorMessage
              ? 'border-status-error-default'
              : compact && onboarding
                ? 'border-background-white'
                : 'border-avatar-border'
          } ${compact ? FOCUS_RING_NO_OFFSET_CLASSES : FOCUS_RING_CLASSES}`}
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
          <div className="bg-avatar-overlay absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-75">
            <Camera size={compact ? 22 : 50} className="text-avatar-border" />
          </div>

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
        {compact && (
          <span
            aria-hidden="true"
            onClick={() => fileInputRef.current?.click()}
            className={`border-background-border bg-background-white text-text-secondary hover:text-text-primary absolute grid cursor-pointer place-items-center rounded-full border transition-colors ${
              onboarding
                ? 'shadow-editor-avatar-camera right-px bottom-px size-7'
                : 'right-0 bottom-0 size-8 shadow-xs'
            }`}
          >
            <Camera className="size-4" />
          </span>
        )}
      </div>
      {showError && errorMessage && (
        <p
          className={
            compact
              ? 'text-status-error-default mt-2 w-max max-w-[260px] text-left text-sm font-medium'
              : 'text-status-error-default mt-2 text-center text-sm font-medium lg:text-left'
          }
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
