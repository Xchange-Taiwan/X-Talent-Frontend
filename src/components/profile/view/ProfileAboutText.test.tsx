import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProfileAboutText, splitAboutParagraphs } from './ProfileAboutText';

const NL = String.fromCharCode(10);

describe('splitAboutParagraphs (#1006)', () => {
  it('splits on blank lines, keeps single line breaks inside a paragraph, and drops empty paragraphs', () => {
    expect(
      splitAboutParagraphs(
        ['第一段', '第一段第二行', '', '', '第二段', '   ', '第三段'].join(NL)
      )
    ).toEqual([['第一段', '第一段第二行'].join(NL), '第二段', '第三段']);
  });

  it('handles Windows line endings and surrounding whitespace', () => {
    expect(splitAboutParagraphs('  A\r\n\r\nB  ')).toEqual(['A', 'B']);
  });

  it('returns an empty list for empty or whitespace-only text', () => {
    expect(splitAboutParagraphs('')).toEqual([]);
    expect(splitAboutParagraphs('  \n \n')).toEqual([]);
    expect(splitAboutParagraphs(undefined)).toEqual([]);
  });
});

describe('ProfileAboutText (#1006)', () => {
  it('renders each paragraph as a secondary 14px/24px <p> spaced 16px apart', () => {
    const { container } = render(
      <ProfileAboutText text={['第一段', '', '第二段'].join(NL)} />
    );

    const wrapper = container.firstElementChild;
    expect(wrapper).toHaveClass('space-y-4');

    const first = screen.getByText('第一段');
    expect(first.tagName).toBe('P');
    expect(first).toHaveClass(
      'text-text-secondary',
      'text-sm',
      'leading-6',
      'tracking-[0.05em]',
      'whitespace-pre-line',
      'break-words'
    );
    expect(screen.getByText('第二段').tagName).toBe('P');
  });

  it('renders nothing when the text has no content', () => {
    const { container } = render(<ProfileAboutText text="   " />);
    expect(container.firstChild).toBeNull();
  });
});
