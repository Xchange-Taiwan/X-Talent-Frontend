import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useSession } from 'next-auth/react';
import React from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PRESET_AVATAR_URLS } from '@/lib/avatar/avatarUrl';

import { AvatarFieldError, AvatarSection } from './AvatarSection';

vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/components/ui/avatar-upload', () => ({
  default: ({
    avatarUrl,
    showError,
    onboarding,
  }: {
    avatarUrl: string;
    showError?: boolean;
    onboarding?: boolean;
  }) => (
    <div
      data-testid="avatar-upload-url"
      data-show-error={String(showError ?? true)}
      data-onboarding={String(onboarding ?? false)}
    >
      {avatarUrl}
    </div>
  ),
}));

interface TestFormValues {
  avatar: string;
  avatarFile?: File;
}

function Harness({
  defaultAvatar = '',
  onReady,
}: {
  defaultAvatar?: string;
  onReady?: (methods: ReturnType<typeof useForm<TestFormValues>>) => void;
}) {
  const methods = useForm<TestFormValues>({
    defaultValues: { avatar: defaultAvatar, avatarFile: undefined },
  });
  React.useEffect(() => {
    onReady?.(methods);
  }, [methods, onReady]);

  return (
    <FormProvider {...methods}>
      <AvatarSection control={methods.control} name="avatarFile" />
    </FormProvider>
  );
}

describe('AvatarSection (#905)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: '42',
          name: 'Test User',
          avatar: 'https://cdn.example.com/session-oauth-avatar.jpg',
        },
        expires: '2099-01-01',
      },
      status: 'authenticated',
      update: vi.fn(),
    });
  });

  it('falls back to session.user.avatar when watched avatar is default empty string and not dirty', () => {
    render(<Harness defaultAvatar="" />);
    expect(screen.getByTestId('avatar-upload-url')).toHaveTextContent(
      'https://cdn.example.com/session-oauth-avatar.jpg'
    );
  });

  it('prefers non-empty form avatar over session.user.avatar once hydrated', () => {
    render(
      <Harness defaultAvatar="https://s3.amazonaws.com/bucket/files/42/avatar?v=123" />
    );
    expect(screen.getByTestId('avatar-upload-url')).toHaveTextContent(
      'https://s3.amazonaws.com/bucket/files/42/avatar?v=123'
    );
  });

  it('reflects explicit user clear (dirty empty string) instead of falling back to stale session avatar', () => {
    let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
    render(
      <Harness
        defaultAvatar="https://s3.amazonaws.com/bucket/files/42/avatar?v=123"
        onReady={(m) => {
          formMethods = m;
        }}
      />
    );

    act(() => {
      formMethods?.setValue('avatar', '', { shouldDirty: true });
    });

    expect(screen.getByTestId('avatar-upload-url')).toHaveTextContent('');
  });
});

function MenteeHarness({
  variant,
  onReady,
}: {
  variant: 'default' | 'compact';
  onReady?: (methods: ReturnType<typeof useForm<TestFormValues>>) => void;
}) {
  const methods = useForm<TestFormValues>({
    defaultValues: { avatar: '', avatarFile: undefined },
  });
  React.useEffect(() => {
    onReady?.(methods);
  }, [methods, onReady]);

  return (
    <FormProvider {...methods}>
      <AvatarSection
        control={methods.control}
        name="avatarFile"
        isMentor={false}
        onSelectPresetAvatar={vi.fn()}
        variant={variant}
        id="avatarFile"
      />
    </FormProvider>
  );
}

describe('AvatarSection Mentee avatar upload failure feedback (#981)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: '42', name: 'Mentee User', avatar: '' },
        expires: '2099-01-01',
      },
      status: 'authenticated',
      update: vi.fn(),
    });
  });

  it.each(['default', 'compact'] as const)(
    'renders the avatarFile field error inline for Mentees (%s variant)',
    (variant) => {
      let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
      render(
        <MenteeHarness
          variant={variant}
          onReady={(m) => {
            formMethods = m;
          }}
        />
      );

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      act(() => {
        formMethods?.setError('avatarFile', {
          type: 'manual',
          message: '頭像上傳失敗，請重新選擇。',
        });
      });

      expect(screen.getByRole('alert')).toHaveTextContent(
        '頭像上傳失敗，請重新選擇。'
      );

      act(() => {
        formMethods?.clearErrors('avatarFile');
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    }
  );
});

describe('AvatarSection compact layout (#1007, #1005)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: '42', name: 'Mentee User', avatar: '' },
        expires: '2099-01-01',
      },
      status: 'authenticated',
      update: vi.fn(),
    });
  });

  it('draws the Mentee editor avatar with a 3px white ring and a 28px camera button', () => {
    render(<MenteeHarness variant="compact" />);

    const trigger = screen.getByRole('button', { name: '點擊編輯頭像' });
    expect(trigger).toHaveClass(
      'size-16',
      'sm:size-[88px]',
      'border-[3px]',
      'border-background-white',
      'shadow-editor-avatar'
    );
    expect(trigger).not.toHaveClass('border-background-border');

    const camera = screen.getByRole('button', { name: '編輯頭像' });
    expect(camera).toHaveClass('size-7', 'shadow-editor-avatar-camera');
    expect(camera).not.toHaveClass('size-8');
  });

  it('keeps the Mentee avatar column at the avatar width when an error shows', () => {
    let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
    const { container } = render(
      <MenteeHarness
        variant="compact"
        onReady={(m) => {
          formMethods = m;
        }}
      />
    );
    act(() => {
      formMethods?.setError('avatarFile', {
        type: 'manual',
        message: '頭像上傳失敗，請重新選擇。',
      });
    });

    expect(container.querySelector('#avatarFile')).toHaveClass(
      'w-16',
      'sm:w-[88px]'
    );
    expect(screen.getByRole('alert')).toHaveClass('w-max', 'max-w-[260px]');
  });

  it('pins the Mentor compact avatar column to the avatar width', () => {
    function MentorHarness() {
      const methods = useForm<TestFormValues>({
        defaultValues: { avatar: '', avatarFile: undefined },
      });
      return (
        <FormProvider {...methods}>
          <AvatarSection
            control={methods.control}
            name="avatarFile"
            isMentor
            variant="compact"
            id="avatarFile"
          />
        </FormProvider>
      );
    }
    const { container } = render(<MentorHarness />);
    // The 2px focus-ring gutter is cancelled by a negative margin, so the
    // column still occupies exactly 64 / 88px in the layout.
    expect(container.querySelector('#avatarFile')).toHaveClass(
      'w-[68px]',
      'sm:w-[92px]',
      'shrink-0',
      'p-0.5',
      '-m-0.5'
    );
  });
});

describe('AvatarSection edit-page error row (#1007 review)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: '42', name: 'Mentee User', avatar: '' },
        expires: '2099-01-01',
      },
      status: 'authenticated',
      update: vi.fn(),
    });
  });

  function EditPageHarness({
    isMentor = false,
    onReady,
  }: {
    isMentor?: boolean;
    onReady?: (methods: ReturnType<typeof useForm<TestFormValues>>) => void;
  }) {
    const methods = useForm<TestFormValues>({
      defaultValues: { avatar: '', avatarFile: undefined },
    });
    React.useEffect(() => {
      onReady?.(methods);
    }, [methods, onReady]);
    return (
      <FormProvider {...methods}>
        <div data-testid="identity-grid">
          <AvatarSection
            control={methods.control}
            name="avatarFile"
            isMentor={isMentor}
            onSelectPresetAvatar={isMentor ? undefined : vi.fn()}
            variant="compact"
            id="avatarFile"
            inlineError={false}
          />
          <AvatarFieldError
            control={methods.control}
            name="avatarFile"
            className="col-span-full"
          />
        </div>
      </FormProvider>
    );
  }

  it('renders the Mentee error once, as a full-width row outside the avatar column', () => {
    let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
    const { container } = render(
      <EditPageHarness
        onReady={(m) => {
          formMethods = m;
        }}
      />
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    act(() => {
      formMethods?.setError('avatarFile', {
        type: 'manual',
        message: '頭像上傳失敗，請重新選擇。',
      });
    });

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveAttribute('data-testid', 'mentee-avatar-error');
    expect(alerts[0]).toHaveClass('col-span-full');
    expect(alerts[0]).not.toHaveClass('w-max');
    expect(container.querySelector('#avatarFile')).not.toContainElement(
      alerts[0]
    );
  });

  it('asks AvatarUpload not to render its own error for the Mentor compact avatar', () => {
    render(<EditPageHarness isMentor />);
    expect(screen.getByTestId('avatar-upload-url')).toHaveAttribute(
      'data-show-error',
      'false'
    );
  });

  it('keeps the inline (overflowing) error by default, as the mentor wizard step 2 uses', () => {
    let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
    const { container } = render(
      <MenteeHarness
        variant="compact"
        onReady={(m) => {
          formMethods = m;
        }}
      />
    );
    act(() => {
      formMethods?.setError('avatarFile', { type: 'manual', message: '錯誤' });
    });
    expect(container.querySelector('#avatarFile')).toContainElement(
      screen.getByRole('alert')
    );
  });
});

describe('AvatarSection mentee dialog focus (#1007 QA)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: 'unauthenticated',
      update: vi.fn(),
    });
  });

  function MenteeHarness({
    variant,
  }: {
    variant: 'default' | 'compact' | 'onboarding';
  }) {
    const methods = useForm<TestFormValues>({
      defaultValues: { avatar: '', avatarFile: undefined },
    });
    return (
      <FormProvider {...methods}>
        <AvatarSection
          control={methods.control}
          name="avatarFile"
          variant={variant}
          onSelectPresetAvatar={vi.fn()}
        />
      </FormProvider>
    );
  }

  it.each([
    ['Escape', 'default'],
    ['取消', 'default'],
    ['儲存頭像', 'default'],
    ['Escape', 'compact'],
    ['Escape', 'onboarding'],
    ['取消', 'onboarding'],
  ] as const)(
    'returns focus to 「編輯頭像」 after closing with %s (%s)',
    async (how, variant) => {
      render(<MenteeHarness variant={variant} />);
      const opener = screen.getByRole('button', { name: '編輯頭像' });
      opener.focus();
      fireEvent.click(opener);
      const dialog = await screen.findByRole('dialog');

      if (how === 'Escape') {
        fireEvent.keyDown(dialog, { key: 'Escape' });
      } else {
        fireEvent.click(screen.getByRole('button', { name: how }));
      }

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: '編輯頭像' })
        );
      });
    }
  );
});

describe('AvatarSection onboarding variant (#1015, Bonny 12/09 prototype)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: 'unauthenticated',
      update: vi.fn(),
    });
  });

  function OnboardingMentee({
    onSelectPresetAvatar = vi.fn(),
    onReady,
  }: {
    onSelectPresetAvatar?: (url: string) => void;
    onReady?: (methods: ReturnType<typeof useForm<TestFormValues>>) => void;
  }) {
    const methods = useForm<TestFormValues>({
      defaultValues: { avatar: '', avatarFile: undefined },
    });
    React.useEffect(() => {
      onReady?.(methods);
    }, [methods, onReady]);
    return (
      <FormProvider {...methods}>
        <AvatarSection
          control={methods.control}
          name="avatarFile"
          isMentor={false}
          variant="onboarding"
          id="avatarFile"
          hint="可上傳照片，或點擊頭像選擇預設插畫。"
          onSelectPresetAvatar={onSelectPresetAvatar}
        />
      </FormProvider>
    );
  }

  it('Mentee: one trigger holds the 92px ring avatar, 個人頭像, the outlined 編輯頭像 pill and the hint', () => {
    render(<OnboardingMentee />);

    const trigger = screen.getByRole('button', { name: '編輯頭像' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveTextContent('個人頭像');
    expect(trigger).toHaveAccessibleDescription(
      '可上傳照片，或點擊頭像選擇預設插畫。'
    );
    // 3px white ring + card shadow; 76px on mobile, 92px from sm.
    expect(screen.getByTestId('onboarding-avatar-image')).toHaveClass(
      'size-[76px]',
      'sm:size-[92px]',
      'border-[3px]',
      'border-background-white',
      'rounded-full'
    );
    // 44px tall, 16px radius, 1px brand outline, brand text, 20px side padding.
    expect(screen.getByTestId('onboarding-avatar-pill')).toHaveClass(
      'h-11',
      'rounded-2xl',
      'border',
      'border-brand-600',
      'text-brand-700',
      'px-5'
    );
    expect(trigger).toHaveClass('gap-[13px]', 'sm:gap-[22px]');
  });

  it('Mentee: the trigger is a real button with a full focus ring and room around it so the ring is not clipped', () => {
    render(<OnboardingMentee />);
    const trigger = screen.getByRole('button', { name: '編輯頭像' });
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-ring',
      '-m-1',
      'p-1',
      'rounded-2xl'
    );
    expect(trigger).not.toHaveAttribute('tabindex', '-1');
  });

  it('Mentee: the dialog offers 上傳照片 and the six presets, and saving a preset still calls onSelectPresetAvatar', async () => {
    const onSelectPresetAvatar = vi.fn();
    render(<OnboardingMentee onSelectPresetAvatar={onSelectPresetAvatar} />);

    fireEvent.click(screen.getByRole('button', { name: '編輯頭像' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: '編輯個人頭像' })
    ).toBeInTheDocument();
    expect(
      dialog.querySelector('input[type="file"][aria-label="選擇個人照片"]')
    ).not.toBeNull();
    const presets = within(dialog)
      .getAllByRole('button')
      .filter((b) => /^預設頭像 \d$/.test(b.getAttribute('aria-label') ?? ''));
    expect(presets).toHaveLength(6);

    fireEvent.click(within(dialog).getByRole('button', { name: '預設頭像 3' }));
    expect(
      within(dialog).getByRole('button', { name: '預設頭像 3' })
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(dialog).getByRole('button', { name: '儲存頭像' }));

    expect(onSelectPresetAvatar).toHaveBeenCalledTimes(1);
    expect(onSelectPresetAvatar).toHaveBeenCalledWith(PRESET_AVATAR_URLS[2]);
  });

  it('Mentee: an upload failure error shows under the trigger without widening it', () => {
    let formMethods: ReturnType<typeof useForm<TestFormValues>> | undefined;
    render(
      <OnboardingMentee
        onReady={(m) => {
          formMethods = m;
        }}
      />
    );
    act(() => {
      formMethods?.setError('avatarFile', {
        type: 'manual',
        message: '頭像上傳失敗，請重新選擇。',
      });
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      '頭像上傳失敗，請重新選擇。'
    );
  });

  it('Mentor: passes the onboarding look to the avatar upload', () => {
    function OnboardingMentor() {
      const methods = useForm<TestFormValues>({
        defaultValues: { avatar: '', avatarFile: undefined },
      });
      return (
        <FormProvider {...methods}>
          <AvatarSection
            control={methods.control}
            name="avatarFile"
            isMentor
            variant="onboarding"
            id="avatarFile"
          />
        </FormProvider>
      );
    }
    const { container } = render(<OnboardingMentor />);
    expect(container.querySelector('#avatarFile')).toHaveClass(
      'w-[68px]',
      'sm:w-[92px]'
    );
    expect(screen.getByTestId('avatar-upload-url')).toHaveAttribute(
      'data-onboarding',
      'true'
    );
  });
});
