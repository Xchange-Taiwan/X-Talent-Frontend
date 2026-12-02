import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  EducationSection,
  ExperienceSection,
  WorkExperienceSection,
} from './ExperienceSection';

const NL = String.fromCharCode(10);

describe('ExperienceSection (#857)', () => {
  it('renders work experience descriptions with whitespace-pre-line and break-words', () => {
    const multilineDescription = [
      '負責大型分散式系統架構：',
      '1. 提升系統吞吐量 40%',
      '2. 建立跨區容災機制 https://example.com/very/long/architecture/url',
    ].join(NL);

    render(
      <WorkExperienceSection
        workExperiences={[
          {
            job: 'Staff Backend Engineer',
            company: 'Cloud Corp',
            job_period_start: '2021',
            job_period_end: '至今',
            job_location: 'TWN',
            industry: 'TECH',
            is_primary: true,
            description: multilineDescription,
          },
        ]}
      />
    );

    const heading = screen.getByRole('heading', {
      name: 'Staff Backend Engineer',
    });
    expect(heading).toBeInTheDocument();
    expect(screen.getByText('Cloud Corp · 台灣 · TECH')).toBeInTheDocument();
    expect(screen.getByText('2021 — 至今')).toBeInTheDocument();

    const descriptionParagraph = screen.getByText(/負責大型分散式系統架構/);
    expect(descriptionParagraph).toHaveClass(
      'whitespace-pre-line',
      'break-words'
    );
    expect(descriptionParagraph.textContent).toBe(multilineDescription);
  });

  it('renders school as heading and subject below in EducationSection while omitting empty description', () => {
    render(
      <EducationSection
        educations={[
          {
            subject: '資訊工程學系',
            school: '國立臺灣大學',
            education_period_start: '2017',
            education_period_end: '2021',
          },
        ]}
      />
    );

    const heading = screen.getByRole('heading', { name: '國立臺灣大學' });
    expect(heading).toBeInTheDocument();
    expect(screen.getByText('資訊工程學系')).toBeInTheDocument();
    expect(screen.getByText('2017 — 2021')).toBeInTheDocument();
  });

  it('stacks items 28px apart without dividers and uses an outlined 40px briefcase-business icon frame with a 16px gap (#1006)', () => {
    const { container } = render(
      <WorkExperienceSection
        workExperiences={[
          {
            job: 'Role A',
            company: 'Company A',
            job_period_start: '2020',
            job_period_end: '2022',
            job_location: 'TWN',
            industry: 'TECH',
            is_primary: true,
            description: '',
          },
          {
            job: 'Role B',
            company: 'Company B',
            job_period_start: '2022',
            job_period_end: '至今',
            job_location: 'TWN',
            industry: 'TECH',
            is_primary: false,
            description: '',
          },
        ]}
      />
    );

    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    const list = container.firstElementChild;
    expect(list).toHaveClass('flex', 'flex-col', 'gap-7');

    const title = screen.getByRole('heading', { name: 'Role A' });
    expect(title).toHaveClass('text-base', 'font-medium', 'leading-[22px]');

    const article = title.closest('article');
    expect(article).toHaveClass('gap-4');
    const iconFrame = article?.querySelector('[aria-hidden="true"]');
    expect(iconFrame).toHaveClass(
      'size-10',
      'rounded-lg',
      'border',
      'border-background-border',
      'bg-transparent'
    );
    expect(iconFrame?.querySelector('svg')).toHaveClass(
      'lucide-briefcase-business'
    );
  });

  it('renders multiple items in ExperienceSection', () => {
    render(
      <ExperienceSection
        items={[
          {
            title: 'Role A',
            subtitle: 'Company A',
            startDate: '2020',
            endDate: '2022',
            description: ['Line 1', 'Line 2'].join(NL),
          },
          {
            title: 'Role B',
            subtitle: 'Company B',
            startDate: '2022',
            endDate: '2024',
          },
        ]}
      />
    );

    expect(screen.getByRole('heading', { name: 'Role A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Role B' })).toBeInTheDocument();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });
});
