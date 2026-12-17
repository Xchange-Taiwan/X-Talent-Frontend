import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { EditPageHeader, EditSaveBar } from './EditPageHeader';

/**
 * X-Tracker #1038: profile editor 取消 / 儲存變更 clicks. Click counts only;
 * a real save stays on profile_update_submitted / the DB (#950).
 */
describe('profile edit 取消 / 儲存 clicks (X-Tracker #1038)', () => {
  const payloadOf = (el: Element) => getAnalyticsClickPayloadFromElement(el);

  it('page header sends profile_edit_save_click / profile_edit_cancel_click', () => {
    render(<EditPageHeader isSaving={false} onBack={vi.fn()} />);
    expect(payloadOf(screen.getByRole('button', { name: '儲存變更' }))).toEqual(
      {
        buttonId: 'profile_edit_save_click',
        feature: 'profile',
        location: 'profile_edit_header',
      }
    );
    expect(payloadOf(screen.getByRole('button', { name: '取消' }))).toEqual({
      buttonId: 'profile_edit_cancel_click',
      feature: 'profile',
      location: 'profile_edit_header',
    });
  });

  it('bottom save bar sends the same ids with location profile_edit_save_bar', () => {
    render(<EditSaveBar visible isSaving={false} onBack={vi.fn()} />);
    const bar = screen.getByTestId('edit-save-bar');
    expect(
      payloadOf(within(bar).getByRole('button', { name: '儲存變更' }))
    ).toEqual({
      buttonId: 'profile_edit_save_click',
      feature: 'profile',
      location: 'profile_edit_save_bar',
    });
    expect(
      payloadOf(within(bar).getByRole('button', { name: '取消' }))
    ).toEqual({
      buttonId: 'profile_edit_cancel_click',
      feature: 'profile',
      location: 'profile_edit_save_bar',
    });
  });

  it('sends nothing while saving', () => {
    render(<EditPageHeader isSaving onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '儲存中...' })
    ).toBeInTheDocument();
    for (const button of screen.getAllByRole('button')) {
      expect(payloadOf(button)).toBeNull();
    }
  });

  it('bottom save bar sends nothing while saving', () => {
    render(<EditSaveBar visible isSaving onBack={vi.fn()} />);
    const bar = screen.getByTestId('edit-save-bar');
    expect(
      within(bar).getByRole('button', { name: '取消' })
    ).toBeInTheDocument();
    expect(
      within(bar).getByRole('button', { name: '儲存中...' })
    ).toBeInTheDocument();
    for (const button of within(bar).getAllByRole('button')) {
      expect(payloadOf(button)).toBeNull();
    }
  });

  it('儲存變更 sends nothing when submit is disabled', () => {
    render(<EditPageHeader isSaving={false} onBack={vi.fn()} submitDisabled />);
    expect(
      payloadOf(screen.getByRole('button', { name: '儲存變更' }))
    ).toBeNull();
  });

  it('bottom save bar 儲存變更 sends nothing when submit is disabled', () => {
    render(
      <EditSaveBar visible isSaving={false} onBack={vi.fn()} submitDisabled />
    );
    const bar = screen.getByTestId('edit-save-bar');
    expect(
      payloadOf(within(bar).getByRole('button', { name: '儲存變更' }))
    ).toBeNull();
  });
});
