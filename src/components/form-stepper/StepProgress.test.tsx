import { render, screen } from '@testing-library/react';
import { UserRound } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { StepProgress } from './StepProgress';

describe('StepProgress label fallbacks (#1015)', () => {
  it('title-only steps: the stepper text and the caption both use the title', () => {
    render(
      <StepProgress
        steps={[
          { id: 'a', title: '個人資料' },
          { id: 'b', title: '職涯背景' },
        ]}
        currentIndex={1}
      />
    );
    expect(screen.getByTestId('step-stepper-a')).toHaveTextContent('個人資料');
    expect(screen.getByTestId('step-stepper-b')).toHaveTextContent('職涯背景');
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '職涯背景'
    );
  });

  it('label without progressLabel: the caption uses the label, the stepper uses the label', () => {
    render(
      <StepProgress
        steps={[
          { id: 'a', title: '身分資料', label: '姓名與 LinkedIn' },
          { id: 'b', title: '基本資料' },
        ]}
        currentIndex={0}
      />
    );
    expect(screen.getByTestId('step-stepper-a')).toHaveTextContent(
      '姓名與 LinkedIn'
    );
    const caption = screen.getByTestId('step-progress-caption');
    expect(caption).toHaveTextContent('姓名與 LinkedIn');
    expect(caption).not.toHaveTextContent('身分資料');
  });

  it('progressLabel only changes the caption, never the stepper name', () => {
    render(
      <StepProgress
        steps={[
          {
            id: 'a',
            title: '個人資料',
            progressLabel: '頭像與姓名',
            icon: UserRound,
          },
        ]}
        currentIndex={0}
      />
    );
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '頭像與姓名'
    );
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '1 / 1'
    );
    expect(screen.getByTestId('step-stepper-a')).toHaveTextContent('個人資料');
    expect(screen.getByTestId('step-stepper-a')).not.toHaveTextContent(
      '頭像與姓名'
    );
  });

  it('exposes one progressbar with the current step in its value text', () => {
    render(
      <StepProgress
        steps={[
          { id: 'a', title: '一' },
          { id: 'b', title: '二' },
          { id: 'c', title: '三' },
        ]}
        currentIndex={1}
      />
    );
    const bar = screen.getByRole('progressbar', { name: '資料建立進度' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '3');
    expect(bar).toHaveAttribute('aria-valuetext', '第 2 步，共 3 步：二');
  });

  it('keeps a long stepper label from pushing the row wider than the card (truncates)', () => {
    render(
      <StepProgress
        steps={[{ id: 'a', title: '很長很長很長很長的步驟名稱' }]}
        currentIndex={0}
      />
    );
    const item = screen.getByTestId('step-stepper-a');
    expect(item).toHaveClass('min-w-0');
    expect(item.lastElementChild).toHaveClass('min-w-0', 'truncate');
  });
});
