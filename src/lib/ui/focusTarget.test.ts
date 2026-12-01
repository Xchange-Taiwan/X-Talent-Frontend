import { describe, expect, it } from 'vitest';

import { findFieldFocusTarget } from './focusTarget';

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
