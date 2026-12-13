import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

vi.mock('next/dynamic', () => ({
  default: () => {
    const MockAvatarCropModal = ({
      isOpen,
      onSave,
      onClose,
    }: {
      isOpen: boolean;
      onSave: (blob: Blob) => void;
      onClose: () => void;
    }) =>
      isOpen ? (
        <div data-testid="mock-crop-modal">
          <button
            type="button"
            onClick={() => {
              onSave(new Blob(['cropped-bytes'], { type: 'image/png' }));
              onClose();
            }}
          >
            完成裁切
          </button>
        </div>
      ) : null;
    return MockAvatarCropModal;
  },
}));

import { MenteeAvatarDialog } from './MenteeAvatarDialog';

describe('MenteeAvatarDialog (#828)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-preview-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('renders dialog title, preview trigger, 6 preset avatar buttons, and fallback default avatar when none selected', () => {
    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={vi.fn()}
        currentAvatarUrl=""
        userName="林小英"
        onSavePreset={vi.fn()}
        onSaveCustomFile={vi.fn()}
      />
    );

    expect(
      screen.getByRole('heading', { name: '編輯頭像' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '編輯個人頭像' })
    ).toBeInTheDocument();

    for (let i = 1; i <= 6; i += 1) {
      const btn = screen.getByRole('button', { name: `預設頭像 ${i}` });
      expect(btn).toBeInTheDocument();
      expect(btn).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('highlights selected preset with aria-pressed="true" and calls onSavePreset with /avatars/default_3.webp on confirm', () => {
    const onSavePreset = vi.fn();
    const onSaveCustomFile = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={onOpenChange}
        currentAvatarUrl=""
        userName="林小英"
        onSavePreset={onSavePreset}
        onSaveCustomFile={onSaveCustomFile}
      />
    );

    const preset3 = screen.getByRole('button', { name: '預設頭像 3' });
    fireEvent.click(preset3);
    expect(preset3).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: '儲存頭像' }));

    expect(onSavePreset).toHaveBeenCalledWith('/avatars/default_3.webp');
    expect(onSaveCustomFile).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('supports uploading and cropping a custom photo, clearing preset selection, and calling onSaveCustomFile', async () => {
    const onSavePreset = vi.fn();
    const onSaveCustomFile = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={onOpenChange}
        currentAvatarUrl="/avatars/default_2.webp"
        userName="林小英"
        onSavePreset={onSavePreset}
        onSaveCustomFile={onSaveCustomFile}
      />
    );

    const preset2 = screen.getByRole('button', { name: '預設頭像 2' });
    expect(preset2).toHaveAttribute('aria-pressed', 'true');

    const fileInput = screen.getByLabelText('選擇個人照片');
    const rawFile = new File(['raw-image'], 'photo.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.change(fileInput, { target: { files: [rawFile] } });

    await waitFor(() => {
      expect(screen.getByTestId('mock-crop-modal')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '完成裁切' }));

    expect(screen.getByRole('button', { name: '預設頭像 2' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    fireEvent.click(screen.getByRole('button', { name: '儲存頭像' }));

    expect(onSaveCustomFile).toHaveBeenCalledTimes(1);
    expect(onSaveCustomFile.mock.calls[0][0]).toBeInstanceOf(File);
    expect(onSavePreset).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('discards draft changes when clicking 取消', () => {
    const onSavePreset = vi.fn();
    const onSaveCustomFile = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={onOpenChange}
        currentAvatarUrl=""
        userName="林小英"
        onSavePreset={onSavePreset}
        onSaveCustomFile={onSaveCustomFile}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '預設頭像 5' }));
    fireEvent.click(screen.getByRole('button', { name: '取消' }));

    expect(onSavePreset).not.toHaveBeenCalled();
    expect(onSaveCustomFile).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('MenteeAvatarDialog Design Hub parity (#1007)', () => {
  const renderOpen = () =>
    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={vi.fn()}
        currentAvatarUrl=""
        onSavePreset={vi.fn()}
        onSaveCustomFile={vi.fn()}
      />
    );

  it('moves initial focus to the dialog title, not the avatar preview, so the dark overlay stays hidden', async () => {
    renderOpen();
    const title = screen.getByRole('heading', { name: '編輯頭像' });
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(title).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).not.toBe(
      screen.getByRole('button', { name: '編輯個人頭像' })
    );
  });

  it('shows the camera overlay only on hover or keyboard focus of the preview', () => {
    renderOpen();
    const preview = screen.getByRole('button', { name: '編輯個人頭像' });
    const overlay = preview.querySelector(
      '[data-testid="avatar-preview-overlay"]'
    );
    expect(overlay).toHaveClass(
      'opacity-0',
      'group-hover:opacity-75',
      'group-focus-visible:opacity-75'
    );
  });

  it('uses the Design Hub sizes: 432px / 16px radius dialog, 20px / 700 title, 3x2 presets', () => {
    renderOpen();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('max-w-[432px]', 'rounded-2xl');
    expect(dialog).not.toHaveClass('max-w-lg');
    expect(screen.getByRole('heading', { name: '編輯頭像' })).toHaveClass(
      'text-xl',
      'font-bold'
    );
    expect(screen.getByText('選擇預設頭像或上傳照片')).toHaveClass('sr-only');

    const presets = screen.getByRole('group', { name: '預設頭像' });
    expect(presets).toHaveClass('grid-cols-[repeat(3,56px)]', 'gap-4');
    expect(presets).not.toHaveClass('sm:grid-cols-6');
    for (const button of Array.from(presets.querySelectorAll('button'))) {
      expect(button).toHaveClass('size-14');
    }

    const preview = screen.getByRole('button', { name: '編輯個人頭像' });
    expect(preview).toHaveClass(
      'size-[88px]',
      'sm:size-[112px]',
      'border-4',
      'border-background-white',
      'bg-avatar-preview-background',
      'shadow-avatar-preview'
    );
    expect(preview).not.toHaveClass('border-brand-500/40');
  });
});

describe('MenteeAvatarDialog vertical rhythm (#1007 review)', () => {
  it('uses the design spacing: 16px between header / body / footer, 24px inside the body', () => {
    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={vi.fn()}
        currentAvatarUrl=""
        onSavePreset={vi.fn()}
        onSaveCustomFile={vi.fn()}
      />
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('gap-4');
    expect(dialog).not.toHaveClass('gap-6');

    // The sr-only description no longer adds the header's space-y gap.
    const title = screen.getByRole('heading', { name: '編輯頭像' });
    const description = screen.getByText('選擇預設頭像或上傳照片');
    expect(title.parentElement).not.toContainElement(description);

    const presets = screen.getByRole('group', { name: '預設頭像' });
    // The 4px ring gutter is cancelled so it doesn't add to the gaps.
    expect(presets).toHaveClass('p-1', '-m-1');
    expect(presets.parentElement).toHaveClass('grid', 'gap-6', 'pt-2');
    // Footer sits 24px under the presets, as in the design.
    expect(
      screen.getByRole('button', { name: '儲存頭像' }).parentElement
    ).toHaveClass('pt-2');
  });
});

describe('MenteeAvatarDialog at 390 (#1007 review)', () => {
  it('uses 44px touch targets on mobile and keeps the 1280 sizes from sm', () => {
    render(
      <MenteeAvatarDialog
        open={true}
        onOpenChange={vi.fn()}
        currentAvatarUrl=""
        onSavePreset={vi.fn()}
        onSaveCustomFile={vi.fn()}
      />
    );
    for (const name of ['取消', '儲存頭像']) {
      expect(screen.getByRole('button', { name })).toHaveClass(
        'h-11',
        'sm:h-10'
      );
    }
    // Design: a 16x44 close button, vertically centred on the 28px title
    // (both centres 38px below the dialog top); 16x16 from sm as before.
    const close = screen.getByRole('button', { name: '關閉' });
    expect(close).toHaveClass('top-4', 'right-4', 'h-11', 'w-4', 'sm:h-4');
    expect(close).toHaveClass('rounded-sm', 'focus-visible:ring-offset-2');
    expect(screen.getAllByRole('button', { name: '關閉' })).toHaveLength(1);
  });

  describe('appearance (#1015)', () => {
    const baseProps = {
      open: true,
      onOpenChange: vi.fn(),
      currentAvatarUrl: '',
      userName: '林小英',
      onSavePreset: vi.fn(),
      onSaveCustomFile: vi.fn(),
    };

    it('default (profile editor): no 上傳照片 button and neutral 取消, unchanged', () => {
      render(<MenteeAvatarDialog {...baseProps} />);
      expect(screen.queryByTestId('avatar-dialog-upload')).toBeNull();
      expect(screen.queryByRole('button', { name: '上傳照片' })).toBeNull();
      const cancel = screen.getByRole('button', { name: '取消' });
      expect(cancel).not.toHaveClass('border-brand-600');
      expect(cancel).not.toHaveClass('hover:bg-brand-50');
      expect(cancel).not.toHaveClass('hover:text-brand-700');
      expect(cancel).not.toHaveClass('min-w-[76px]');
    });

    it('preview avatar: default keeps 88px -> 112px from sm, onboarding is 112px at every width', () => {
      const { unmount } = render(<MenteeAvatarDialog {...baseProps} />);
      const defaultPreview = screen.getByRole('button', {
        name: '編輯個人頭像',
      });
      expect(defaultPreview).toHaveClass('size-[88px]', 'sm:size-[112px]');
      unmount();

      render(<MenteeAvatarDialog {...baseProps} appearance="onboarding" />);
      const onboardingPreview = screen.getByRole('button', {
        name: '編輯個人頭像',
      });
      expect(onboardingPreview).toHaveClass('size-[112px]');
      expect(onboardingPreview).not.toHaveClass('size-[88px]');
      expect(onboardingPreview).not.toHaveClass('sm:size-[112px]');
    });

    it('close button: onboarding keeps a 44px target with the icon centre 24px from the top / right; default stays 16x44 at top-4 / right-4', () => {
      const { unmount } = render(<MenteeAvatarDialog {...baseProps} />);
      const defaultClose = screen.getByRole('button', { name: '關閉' });
      expect(defaultClose).toHaveClass(
        'top-4',
        'right-4',
        'h-11',
        'w-4',
        'sm:h-4'
      );
      expect(defaultClose).not.toHaveClass('w-11', 'top-[3px]', 'right-[3px]');
      unmount();

      render(<MenteeAvatarDialog {...baseProps} appearance="onboarding" />);
      const close = screen.getByRole('button', { name: '關閉' });
      // 2px + 22px (half of 44) = the prototype's 24px icon centre.
      expect(close).toHaveClass(
        'top-[3px]',
        'right-[3px]',
        'h-11',
        'w-11',
        'rounded-full',
        'sm:rounded-sm',
        'sm:top-4',
        'sm:right-4',
        'sm:h-4',
        'sm:w-4'
      );
      expect(close).not.toHaveClass('top-4', 'right-4', 'w-4', 'rounded-lg');
      // No ring offset on mobile, so the ring is not clipped by the dialog.
      expect(close).toHaveClass(
        'focus-visible:ring-2',
        'sm:focus-visible:ring-offset-2'
      );
      expect(close).not.toHaveClass('focus-visible:ring-offset-2');
    });

    it('onboarding: a visible 上傳照片 button with a camera icon opens the file picker; 取消 is teal outline', () => {
      render(<MenteeAvatarDialog {...baseProps} appearance="onboarding" />);
      const upload = screen.getByRole('button', { name: '上傳照片' });
      expect(upload).toHaveClass('h-11');
      expect(upload.querySelector('svg')).not.toBeNull();

      const input = screen.getByLabelText('選擇個人照片') as HTMLInputElement;
      const clickSpy = vi.spyOn(input, 'click');
      fireEvent.click(upload);
      expect(clickSpy).toHaveBeenCalledTimes(1);

      expect(screen.getByRole('button', { name: '取消' })).toHaveClass(
        'border-brand-600',
        'text-brand-700',
        'hover:bg-brand-50',
        'hover:text-brand-700',
        'min-w-[76px]',
        'h-11'
      );
      expect(screen.getByRole('button', { name: '儲存頭像' })).toHaveClass(
        'h-11'
      );
    });

    it('onboarding: title weight 500, 取消 weight 400, soft dialog shadow, 44% scrim overlay on hover and focus, brand-50 presets, centred preview', () => {
      const { unmount } = render(
        <MenteeAvatarDialog {...baseProps} appearance="onboarding" />
      );
      expect(screen.getByRole('heading', { name: '編輯頭像' })).toHaveClass(
        'font-medium'
      );
      expect(screen.getByRole('heading', { name: '編輯頭像' })).not.toHaveClass(
        'font-bold'
      );
      expect(screen.getByRole('button', { name: '取消' })).toHaveClass(
        'font-normal'
      );
      expect(screen.getByRole('dialog')).toHaveClass(
        'shadow-onboarding-dialog'
      );
      const overlay = screen.getByTestId('avatar-preview-overlay');
      // Prototype .xt-image-edit-affordance: opacity 0 -> 1 over 150ms with a
      // rgba(30,32,38,.44) scrim, on hover and on keyboard focus.
      expect(overlay).toHaveClass(
        'opacity-0',
        'bg-avatar-scrim/[0.44]',
        'group-hover:opacity-100',
        'group-focus-visible:opacity-100',
        'transition-opacity',
        'duration-150',
        'motion-reduce:transition-none'
      );
      expect(overlay).not.toHaveClass(
        'bg-avatar-overlay',
        'group-hover:opacity-75'
      );
      // The preview is centred over the wider 上傳照片 button.
      const wrapper = screen.getByRole('button', { name: '編輯個人頭像' })
        .parentElement as HTMLElement;
      expect(wrapper).toHaveClass(
        'flex',
        'flex-col',
        'items-center',
        'justify-self-center'
      );
      // Unselected preset: brand-50 hover; selected preset: brand-50 fill.
      expect(screen.getByRole('button', { name: '預設頭像 2' })).toHaveClass(
        'hover:bg-brand-50',
        'border-transparent'
      );
      expect(
        screen.getByRole('button', { name: '預設頭像 2' })
      ).not.toHaveClass('hover:bg-background-bottom');
      fireEvent.click(screen.getByRole('button', { name: '預設頭像 2' }));
      expect(screen.getByRole('button', { name: '預設頭像 2' })).toHaveClass(
        'border-brand-700',
        'bg-brand-50'
      );
      unmount();
    });

    it('default (profile editor): bold title, grey preset hover, overlay on hover, shared shadow, unchanged', () => {
      render(<MenteeAvatarDialog {...baseProps} />);
      expect(screen.getByRole('heading', { name: '編輯頭像' })).toHaveClass(
        'font-bold'
      );
      expect(screen.getByRole('button', { name: '取消' })).not.toHaveClass(
        'font-normal'
      );
      expect(screen.getByRole('dialog')).not.toHaveClass(
        'shadow-onboarding-dialog'
      );
      const overlay = screen.getByTestId('avatar-preview-overlay');
      expect(overlay).toHaveClass(
        'bg-avatar-overlay',
        'group-hover:opacity-75',
        'group-focus-visible:opacity-75'
      );
      expect(overlay).not.toHaveClass('group-hover:opacity-100');
      const defaultWrapper = screen.getByRole('button', {
        name: '編輯個人頭像',
      }).parentElement as HTMLElement;
      expect(defaultWrapper.className).toBe('justify-self-center');
      expect(screen.getByRole('button', { name: '預設頭像 2' })).toHaveClass(
        'hover:bg-background-bottom'
      );
      expect(
        screen.getByRole('button', { name: '預設頭像 2' })
      ).not.toHaveClass('hover:bg-brand-50');
      fireEvent.click(screen.getByRole('button', { name: '預設頭像 2' }));
      expect(screen.getByRole('button', { name: '預設頭像 2' })).toHaveClass(
        'bg-brand-100/40'
      );
    });
  });
});
