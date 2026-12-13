import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';

import { FOCUS_RING_CLASSES } from '@/lib/ui/focusRing';

import AvatarUpload from './avatar-upload';

// Mock dynamic import of AvatarCropModal to prevent rendering issues in tests
vi.mock('next/dynamic', () => ({
  default: () => () => <div data-testid="mock-crop-modal">Mock Crop Modal</div>,
}));

// Polyfill URL.createObjectURL for test environment if not present
if (typeof window !== 'undefined' && !window.URL.createObjectURL) {
  window.URL.createObjectURL = vi.fn(() => 'mock-image-url');
}

interface TestFormValues {
  avatar: File | null;
}

const TestFormWrapper: React.FC<{
  avatarUrl?: string;
  onFileChange?: (file: File) => void;
}> = ({ avatarUrl, onFileChange }) => {
  const { control } = useForm<TestFormValues>({
    defaultValues: {
      avatar: null,
    },
  });

  return (
    <AvatarUpload
      control={control}
      name="avatar"
      avatarUrl={avatarUrl}
      onFileChange={onFileChange}
    />
  );
};

describe('AvatarUpload', () => {
  it('renders the avatar upload uploader with correct accessibility attributes', () => {
    render(<TestFormWrapper />);

    const uploadButton = screen.getByRole('button');
    expect(uploadButton).toBeInTheDocument();
    expect(uploadButton).toHaveAttribute('tabindex', '0');
  });

  it('applies the shared focus-visible ring classes to the upload trigger', () => {
    render(<TestFormWrapper />);

    const uploadButton = screen.getByRole('button');
    for (const className of FOCUS_RING_CLASSES.split(' ')) {
      expect(uploadButton).toHaveClass(className);
    }
  });

  it('triggers input click when mouse clicked', () => {
    const { container } = render(<TestFormWrapper />);

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click');

    const uploadButton = screen.getByRole('button');
    fireEvent.click(uploadButton);

    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('triggers input click when Space key is pressed', () => {
    const { container } = render(<TestFormWrapper />);

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click');

    const uploadButton = screen.getByRole('button');

    // Test Space key down
    fireEvent.keyDown(uploadButton, { key: ' ', code: 'Space' });

    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('triggers input click when Enter key is pressed', () => {
    const { container } = render(<TestFormWrapper />);

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click');

    const uploadButton = screen.getByRole('button');

    // Test Enter key down
    fireEvent.keyDown(uploadButton, { key: 'Enter', code: 'Enter' });

    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('does not trigger input click when other keys are pressed', () => {
    const { container } = render(<TestFormWrapper />);

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click');

    const uploadButton = screen.getByRole('button');

    // Test other keys
    fireEvent.keyDown(uploadButton, { key: 'Escape', code: 'Escape' });
    fireEvent.keyDown(uploadButton, { key: 'Tab', code: 'Tab' });

    expect(clickSpy).not.toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  it('does not re-trigger the file input when clicking inside the crop modal', () => {
    const { container } = render(<TestFormWrapper />);

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const clickSpy = vi.spyOn(fileInput, 'click');

    fireEvent.click(screen.getByRole('button')); // open the native picker
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const file = new File(['x'], 'test.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } }); // user picks a file

    // Regression: a click inside the crop modal (e.g. releasing a drag on
    // the editor canvas, or clicking the zoom slider) must not bubble up to
    // the avatar trigger's onClick and reopen the native file picker.
    fireEvent.click(screen.getByTestId('mock-crop-modal'));

    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });
});

describe('AvatarUpload compact error (#1005)', () => {
  function CompactWithError() {
    const { control, setError } = useForm<TestFormValues>({
      defaultValues: { avatar: null },
    });
    React.useEffect(() => {
      setError('avatar', {
        type: 'manual',
        message: '請上傳真人照片，預設頭像僅供預覽',
      });
    }, [setError]);
    return (
      <AvatarUpload control={control} name="avatar" appearance="compact" />
    );
  }

  it('keeps the avatar column at the avatar width so the error cannot push the title aside', async () => {
    const { container } = render(<CompactWithError />);
    const error = await screen.findByText('請上傳真人照片，預設頭像僅供預覽');

    // The column is exactly the avatar size (64 / 88px)...
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('w-16', 'sm:w-[88px]', 'items-start');
    expect(root).not.toHaveClass('inline-flex');
    // ...and the message overflows to the right instead of widening it.
    expect(error).toHaveClass('w-max', 'max-w-[260px]', 'text-left');
    expect(error).not.toHaveClass('text-center');
  });
});

describe('AvatarUpload showError (#1007 review)', () => {
  function CompactHiddenError() {
    const { control, setError } = useForm<TestFormValues>({
      defaultValues: { avatar: null },
    });
    React.useEffect(() => {
      setError('avatar', { type: 'manual', message: '請上傳真人照片' });
    }, [setError]);
    return (
      <AvatarUpload
        control={control}
        name="avatar"
        appearance="compact"
        showError={false}
      />
    );
  }

  it('lets the parent render the error elsewhere but keeps the red ring', async () => {
    render(<CompactHiddenError />);
    const trigger = await screen.findByRole('button');
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText('請上傳真人照片')).not.toBeInTheDocument();
    expect(trigger).toHaveClass('border-status-error-default');
  });
});

describe('AvatarUpload onboarding look (#1015, Bonny 12/09 prototype)', () => {
  function Onboarding({
    appearance,
  }: {
    appearance: 'compact' | 'onboarding';
  }) {
    const { control } = useForm<TestFormValues>({
      defaultValues: { avatar: null },
    });
    return (
      <AvatarUpload control={control} name="avatar" appearance={appearance} />
    );
  }

  it('draws a 3px white ring with the editor shadow and a 28px camera badge 1px inside the corner', () => {
    const { container } = render(<Onboarding appearance="onboarding" />);
    const trigger = screen.getByRole('button', { name: '點擊上傳或更換頭像' });
    expect(trigger).toHaveClass(
      'size-16',
      'sm:size-[88px]',
      'border-[3px]',
      'border-background-white',
      'shadow-editor-avatar'
    );
    expect(trigger).not.toHaveClass('border-avatar-border', 'border-2');

    const badge = container.querySelector('span[aria-hidden="true"]');
    expect(badge).toHaveClass(
      'size-7',
      'right-px',
      'bottom-px',
      'shadow-editor-avatar-camera'
    );
    expect(badge).not.toHaveClass('size-8');
    // Prototype: no hover change, and the badge sits above anything else.
    expect(badge).toHaveClass('z-20');
    expect(container.querySelector('.bg-avatar-overlay')).toBeNull();
  });

  it('keeps the red ring when the avatar has an error', async () => {
    function WithError() {
      const { control, setError } = useForm<TestFormValues>({
        defaultValues: { avatar: null },
      });
      React.useEffect(() => {
        setError('avatar', { type: 'manual', message: '請上傳真人照片' });
      }, [setError]);
      return (
        <AvatarUpload control={control} name="avatar" appearance="onboarding" />
      );
    }
    render(<WithError />);
    await screen.findByText('請上傳真人照片');
    expect(
      screen.getByRole('button', { name: '點擊上傳或更換頭像' })
    ).toHaveClass('border-[3px]', 'border-status-error-default');
  });

  it('leaves the profile editor look (grey 2px border, 32px badge) unchanged', () => {
    const { container } = render(<Onboarding appearance="compact" />);
    const trigger = screen.getByRole('button', { name: '點擊上傳或更換頭像' });
    expect(trigger).toHaveClass(
      'border-2',
      'border-avatar-border',
      'shadow-xs'
    );
    expect(container.querySelector('span[aria-hidden="true"]')).toHaveClass(
      'size-8',
      'right-0',
      'bottom-0'
    );
    // Compact keeps its hover overlay and an un-raised badge.
    expect(container.querySelector('.bg-avatar-overlay')).not.toBeNull();
    expect(container.querySelector('span[aria-hidden="true"]')).not.toHaveClass(
      'z-20'
    );
  });
});

describe('AvatarUpload default appearance (profile edit page regression, #1015)', () => {
  // Expected values are the classes origin/develop rendered before the
  // `appearance` refactor (verified DOM-identical, with and without an error),
  // the profile edit page relies on them.
  function DefaultWithError({ message }: { message?: string }) {
    const { control, setError } = useForm<TestFormValues>({
      defaultValues: { avatar: null },
    });
    React.useEffect(() => {
      if (message) setError('avatar', { type: 'manual', message });
    }, [message, setError]);
    return <AvatarUpload control={control} name="avatar" />;
  }

  it('keeps the original wrapper, trigger and no camera badge', () => {
    const { container } = render(<DefaultWithError />);
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper).toHaveClass(
      'mb-10',
      'flex',
      'flex-col',
      'items-center',
      'lg:items-start'
    );
    expect(wrapper).not.toHaveClass('relative', 'w-16', 'sm:w-[88px]');

    const trigger = screen.getByRole('button', { name: '點擊上傳或更換頭像' });
    expect(trigger).toHaveClass(
      'group',
      'bg-avatar-background',
      'relative',
      'flex',
      'cursor-pointer',
      'items-center',
      'justify-center',
      'overflow-hidden',
      'rounded-full',
      'size-36',
      'lg:h-[150px]',
      'lg:w-[150px]',
      'border-2',
      'border-avatar-border'
    );
    expect(trigger).not.toHaveClass(
      'size-16',
      'shadow-xs',
      'shadow-editor-avatar'
    );
    for (const className of FOCUS_RING_CLASSES.split(' ')) {
      expect(trigger).toHaveClass(className);
    }
    expect(container.querySelector('.bg-avatar-overlay')).not.toBeNull();
    // The camera badge is a compact / onboarding thing only.
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(
      0
    );
  });

  it('shows the field error centred on mobile and left-aligned from lg, with the red ring', () => {
    render(<DefaultWithError message="只允許 jpg / png / gif / webp" />);
    const error = screen.getByText('只允許 jpg / png / gif / webp');
    expect(error).toHaveClass(
      'text-status-error-default',
      'mt-2',
      'text-center',
      'text-sm',
      'font-medium',
      'lg:text-left'
    );
    expect(error).not.toHaveClass('w-max', 'max-w-[260px]');

    const trigger = screen.getByRole('button', { name: '點擊上傳或更換頭像' });
    expect(trigger).toHaveClass('border-status-error-default');
    expect(trigger).not.toHaveClass('border-avatar-border');
  });
});
