import { describe, expect, it } from 'vitest';

import { findFieldFocusTarget, findFieldRevealTarget } from './focusTarget';

function wrapper(html: string): HTMLElement {
  const div = document.createElement('div');
  div.innerHTML = html;
  document.body.appendChild(div);
  return div;
}

describe('findFieldFocusTarget (#1005)', () => {
  it('prefers the control marked aria-invalid', () => {
    const el = wrapper(
      '<input id="a" /><button id="b" aria-invalid="true">x</button>'
    );
    expect(findFieldFocusTarget(el)?.id).toBe('b');
  });

  it('falls back to the first focusable control, skipping hidden mirrors', () => {
    const el = wrapper(
      '<select aria-hidden="true" tabindex="-1"></select><input type="hidden" /><button id="c" disabled>x</button><button id="d">y</button>'
    );
    expect(findFieldFocusTarget(el)?.id).toBe('d');
  });

  it('returns the wrapper itself when it is focusable', () => {
    const el = wrapper('<button id="e">x</button>');
    const button = el.querySelector('button') as HTMLElement;
    expect(findFieldFocusTarget(button)).toBe(button);
  });

  it('returns null when nothing can take focus', () => {
    expect(findFieldFocusTarget(wrapper('<p>text</p>'))).toBeNull();
  });
});

describe('findFieldRevealTarget (#1005)', () => {
  const item = (name: string) =>
    `<div data-form-item><label>${name}</label><input name="${name}" /><p>error</p></div>`;

  it("returns the focused control's FormItem when the wrapper holds several fields", () => {
    const el = wrapper(`<p>工作經驗</p>${item('a')}${item('b')}`);
    const input = el.querySelector('input[name="b"]') as HTMLElement;
    expect(findFieldRevealTarget(el, input)).toBe(input.parentElement);
  });

  it('returns the wrapper when it holds a single field (keeps a Section title in view)', () => {
    const el = wrapper(`<p>姓名</p>${item('name')}`);
    const input = el.querySelector('input') as HTMLElement;
    expect(findFieldRevealTarget(el, input)).toBe(el);
  });

  it('returns the wrapper when the control is not inside a FormItem (e.g. the avatar button)', () => {
    const el = wrapper(
      `<button id="avatar">頭像</button>${item('a')}${item('b')}`
    );
    const button = el.querySelector('#avatar') as HTMLElement;
    expect(findFieldRevealTarget(el, button)).toBe(el);
  });

  it('returns the wrapper when there is no control to focus', () => {
    const el = wrapper(`${item('a')}${item('b')}`);
    expect(findFieldRevealTarget(el, null)).toBe(el);
  });
});
