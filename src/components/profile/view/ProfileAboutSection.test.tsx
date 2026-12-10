import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  hasProfileAboutContent,
  ProfileAboutSection,
} from './ProfileAboutSection';

const NL = String.fromCharCode(10);

describe('hasProfileAboutContent (#1006)', () => {
  it.each([
    ['text about', '你好', null, true],
    ['hashtag only', '', '#軟體', true],
    ['whitespace-only about without hashtag', `  ${NL}\t `, null, false],
    ['empty about and empty hashtag', '', '', false],
    ['null about', null, undefined, false],
  ])('%s → %s', (_label, about, hashtag, expected) => {
    expect(hasProfileAboutContent(about, hashtag)).toBe(expected);
  });
});

describe('ProfileAboutSection (#1006)', () => {
  it('renders 關於我 with the hashtag 12px above the about paragraphs', () => {
    render(
      <ProfileAboutSection
        about={['第一段', '', '第二段'].join(NL)}
        industryHashtag="#軟體"
        hashtagTestId="mentor-industry-hashtag"
        className="mt-7"
      />
    );

    const section = screen.getByRole('heading', {
      level: 2,
      name: '關於我',
    }).parentElement;
    expect(section?.tagName).toBe('SECTION');
    expect(section).toHaveClass('mt-7');
    const hashtag = screen.getByTestId('mentor-industry-hashtag');
    expect(hashtag).toHaveTextContent('#軟體');
    expect(hashtag).toHaveClass('text-brand-700', 'mb-3');
    expect(screen.getByText('第一段')).toBeInTheDocument();
    expect(screen.getByText('第二段')).toBeInTheDocument();
  });

  it('sets the hashtag line-height to 22px below md and keeps 14px / 20px from md (#1011)', () => {
    render(
      <ProfileAboutSection
        about="你好"
        industryHashtag="#軟體"
        hashtagTestId="mentor-industry-hashtag"
      />
    );

    const hashtag = screen.getByTestId('mentor-industry-hashtag');
    expect(hashtag).toHaveClass('text-sm', 'leading-[22px]', 'md:leading-5');
  });

  it('drops the hashtag bottom margin when the about text is whitespace-only', () => {
    render(
      <ProfileAboutSection
        about="   "
        industryHashtag="#軟體"
        hashtagTestId="mentee-industry-hashtag"
      />
    );

    expect(screen.getByText('關於我')).toBeInTheDocument();
    expect(screen.getByTestId('mentee-industry-hashtag')).not.toHaveClass(
      'mb-3'
    );
  });

  it('renders nothing when the about text is whitespace-only and there is no hashtag', () => {
    const { container } = render(
      <ProfileAboutSection
        about={`  ${NL}  `}
        industryHashtag={null}
        hashtagTestId="mentor-industry-hashtag"
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('renders the about text without a hashtag paragraph when there is no hashtag', () => {
    render(
      <ProfileAboutSection
        about="你好"
        industryHashtag={null}
        hashtagTestId="mentor-industry-hashtag"
      />
    );

    expect(screen.getByText('你好')).toBeInTheDocument();
    expect(
      screen.queryByTestId('mentor-industry-hashtag')
    ).not.toBeInTheDocument();
  });
});
