import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import type { Category } from '@/components/ui/category-multi-select';

import { CategoryPickerDialog } from './category-picker-dialog';

const CATEGORIES: Category[] = [
  {
    key: 'frontend',
    label: '前端',
    options: [
      { value: 'react', label: 'React' },
      { value: 'vue', label: 'Vue' },
      { value: 'css', label: 'CSS' },
    ],
  },
  {
    key: 'backend',
    label: '後端',
    options: [
      { value: 'go', label: 'Go' },
      { value: 'node', label: 'Node.js' },
    ],
  },
];

const MANY: Category[] = [
  {
    key: 'all',
    label: '全部',
    options: Array.from({ length: 12 }, (_, i) => ({
      value: `o${i + 1}`,
      label: `選項${i + 1}`,
    })),
  },
];

function Harness({
  categories = CATEGORIES,
  initial = [],
  maxSelected = 10,
  onChange,
}: {
  categories?: Category[];
  initial?: string[];
  maxSelected?: number;
  onChange?: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<string[]>(initial);
  return (
    <>
      <CategoryPickerDialog
        trigger={<Button type="button">新增技能</Button>}
        open={open}
        onOpenChange={setOpen}
        title="選擇技能"
        categories={categories}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        maxSelected={maxSelected}
        searchPlaceholder="搜尋技能"
      />
      <output data-testid="value">{value.join(',')}</output>
    </>
  );
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '新增技能' }));
  return screen.findByRole('dialog');
}

describe('CategoryPickerDialog (#1021)', () => {
  it('opens a centered modal with title, live count, search, expanded groups, 完成 and ×', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['react']} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await openDialog(user);
    // Tablet and desktop: centered, 520px wide, 16px radius, 28px padding.
    expect(dialog).toHaveClass('max-w-[520px]', 'rounded-2xl', 'p-7');
    expect(
      within(dialog).getByRole('heading', { name: /選擇技能/ })
    ).toBeInTheDocument();
    expect(within(dialog).getByText('已選 1 / 10')).toBeInTheDocument();
    expect(within(dialog).getByPlaceholderText('搜尋技能')).toBeInTheDocument();

    // Every group is expanded with a per-group count.
    const front = within(dialog).getByRole('button', {
      name: /前端/,
      expanded: true,
    });
    expect(front).toHaveTextContent('1 / 3');
    expect(
      within(dialog).getByRole('button', { name: /後端/, expanded: true })
    ).toHaveTextContent('0 / 2');
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(5);
    // No footer line until the limit is reached.
    expect(within(dialog).queryByText(/已達上限/)).not.toBeInTheDocument();

    expect(
      within(dialog).getByRole('button', { name: '完成' })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '關閉' })
    ).toBeInTheDocument();
  });

  it('keeps the search box and 完成 in place: only the option list scrolls (#1069)', async () => {
    const user = userEvent.setup();
    render(<Harness categories={MANY} />);
    const dialog = await openDialog(user);
    expect(dialog).toHaveClass('flex', 'flex-col', 'overflow-hidden');
    expect(dialog).toHaveClass(
      'h-[min(584px,calc(100dvh-32px))]',
      'max-sm:h-[min(74dvh,660px)]',
      '[@media(max-height:520px)]:h-[calc(100dvh-16px)]'
    );
    expect(dialog).not.toHaveClass('max-h-[90dvh]');

    const list = within(dialog).getByText('選項1').closest('.overflow-y-auto');
    expect(list).toHaveClass('min-h-0', 'flex-1');
    expect(list).not.toHaveClass('max-h-80');
    expect(list?.parentElement).toHaveClass('min-h-0', 'flex-1');
    expect(list).not.toContainElement(
      within(dialog).getByPlaceholderText('搜尋技能')
    );
    expect(list).not.toContainElement(
      within(dialog).getByRole('button', { name: '完成' })
    );
  });

  it('starts keyboard focus in the search box', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);
    await waitFor(() =>
      expect(within(dialog).getByPlaceholderText('搜尋技能')).toHaveFocus()
    );
  });

  it('searches across groups and keeps matches expanded', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);

    await user.type(within(dialog).getByPlaceholderText('搜尋技能'), 'node');
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
    expect(
      within(dialog).getByRole('checkbox', { name: 'Node.js' })
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: /前端/ })
    ).not.toBeInTheDocument();
  });

  it('collapses and re-expands a group from its header', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);

    const header = within(dialog).getByRole('button', { name: /前端/ });
    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(dialog).queryByRole('checkbox', { name: 'React' })
    ).not.toBeInTheDocument();
    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(dialog).getByRole('checkbox', { name: 'React' })
    ).toBeInTheDocument();
  });

  it('applies picks live: the count, the group count and the value update while it is open', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('checkbox', { name: 'Vue' }));
    expect(onChange).toHaveBeenLastCalledWith(['vue']);
    expect(within(dialog).getByText('已選 1 / 10')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: /前端/ })
    ).toHaveTextContent('1 / 3');
    expect(screen.getByTestId('value')).toHaveTextContent('vue');
  });

  it('locks unchecked options at the limit, keeps checked ones removable and shows why', async () => {
    const user = userEvent.setup();
    const ten = MANY[0].options.slice(0, 10).map((o) => o.value);
    render(<Harness categories={MANY} initial={ten} />);
    const dialog = await openDialog(user);

    expect(within(dialog).getByText('已選 10 / 10')).toBeInTheDocument();
    expect(within(dialog).getByText(/已達上限 10 項/)).toBeInTheDocument();
    expect(
      within(dialog).getByRole('checkbox', { name: '選項11' })
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('checkbox', { name: '選項12' })
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('checkbox', { name: '選項1' })
    ).toBeEnabled();

    await user.click(within(dialog).getByRole('checkbox', { name: '選項1' }));
    expect(within(dialog).getByText('已選 9 / 10')).toBeInTheDocument();
    expect(within(dialog).queryByText(/已達上限/)).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('checkbox', { name: '選項11' })
    ).toBeEnabled();
  });

  it('toggles an option with the Space key', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);

    within(dialog).getByRole('checkbox', { name: 'CSS' }).focus();
    await user.keyboard(' ');
    expect(screen.getByTestId('value')).toHaveTextContent('css');
    await user.keyboard(' ');
    expect(screen.getByTestId('value')).toHaveTextContent('');
  });

  it.each([
    [
      '完成',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: '完成' })),
    ],
    [
      '×',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: '關閉' })),
    ],
    [
      'Esc',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.keyboard('{Escape}'),
    ],
  ])(
    'closes with %s, keeps the picks and returns focus to the button',
    async (_label, close) => {
      const user = userEvent.setup();
      render(<Harness />);
      const dialog = await openDialog(user);
      await user.click(within(dialog).getByRole('checkbox', { name: 'Go' }));

      await close(user);
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(screen.getByTestId('value')).toHaveTextContent('go');
      expect(screen.getByRole('button', { name: '新增技能' })).toHaveFocus();
    }
  );

  it('keeps Tab inside the dialog (focus trap)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);
    await waitFor(() =>
      expect(within(dialog).getByPlaceholderText('搜尋技能')).toHaveFocus()
    );

    for (let i = 0; i < 20; i += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    for (let i = 0; i < 20; i += 1) {
      await user.tab({ shift: true });
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it('forgets the search text when it is closed and opened again', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    let dialog = await openDialog(user);
    await user.type(within(dialog).getByPlaceholderText('搜尋技能'), 'go');
    await user.click(within(dialog).getByRole('button', { name: '完成' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    dialog = await openDialog(user);
    expect(within(dialog).getByPlaceholderText('搜尋技能')).toHaveValue('');
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(5);
  });
});

// #1069 item 7: phones get a bottom sheet. One dialog, restyled below `sm`.
describe('CategoryPickerDialog on phones (#1069)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('focuses the sheet, not the search box, so the keyboard stays closed', async () => {
    const original = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      ...original(query),
      matches: query === '(max-width: 639.98px)',
    }));
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);
    await waitFor(() => expect(dialog).toHaveFocus());
    // The sheet is only a focus container: no browser outline around it.
    expect(dialog).toHaveClass('focus:outline-none');
    expect(within(dialog).getByPlaceholderText('搜尋技能')).not.toHaveFocus();
  });

  it('sits on top of the on-screen keyboard and shrinks to fit', async () => {
    const original = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      ...original(query),
      matches: query === '(max-width: 639.98px)',
    }));
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
    });
    vi.stubGlobal('visualViewport', viewport);
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);
    expect(dialog.style.bottom).toBe('');

    viewport.height = window.innerHeight - 300;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(dialog).toHaveStyle({
      bottom: '300px',
      maxHeight: `${window.innerHeight - 312}px`,
    });

    viewport.height = window.innerHeight;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(dialog.style.bottom).toBe('');
  });

  it('sticks to the bottom edge, full width, with a full-width 完成', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const dialog = await openDialog(user);
    expect(dialog).toHaveClass(
      'max-sm:bottom-0',
      'max-sm:top-auto',
      'max-sm:left-0',
      'max-sm:w-full',
      'max-sm:max-w-none',
      'max-sm:rounded-t-[20px]',
      'max-sm:rounded-b-none'
    );
    expect(within(dialog).getByRole('button', { name: '完成' })).toHaveClass(
      'max-sm:w-full',
      'max-sm:h-12'
    );
  });
});
