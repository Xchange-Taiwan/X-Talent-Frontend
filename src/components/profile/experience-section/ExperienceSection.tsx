'use client';
import { GraduationCap } from 'lucide-react';
import React from 'react';

import {
  EducationExperienceMetadata,
  WorkExperienceMetadata,
} from '@/lib/profile/experienceCodec';
import { resolveLocationLabel } from '@/lib/profile/locations';

import { BriefcaseBusiness } from './BriefcaseBusinessIcon';

type ExperienceItem = {
  title: string;
  subtitle: string;
  description?: string;
  startDate: string;
  endDate: string;
  icon?: React.ReactNode;
};

function formatDisplayEndYear(raw: string): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || trimmed.toLowerCase() === 'now') {
    return '至今';
  }
  return trimmed;
}

const ExperienceItemCard = ({
  title,
  subtitle,
  description,
  startDate,
  endDate,
  icon,
}: ExperienceItem) => {
  const formattedEnd = formatDisplayEndYear(endDate);
  const periodText =
    startDate && formattedEnd
      ? `${startDate} — ${formattedEnd}`
      : startDate || formattedEnd;

  return (
    <article className="flex items-start gap-4">
      {icon && (
        <span
          aria-hidden="true"
          className="border-background-border text-text-secondary grid size-10 shrink-0 place-items-center rounded-lg border bg-transparent"
        >
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="text-text-primary text-base leading-[22px] font-medium break-words">
          {title}
        </h3>
        {subtitle && (
          <p className="text-text-secondary mt-1 text-sm leading-5 break-words">
            {subtitle}
          </p>
        )}
        {periodText && (
          <p className="text-text-tertiary mt-2 text-xs leading-4 tabular-nums">
            {periodText}
          </p>
        )}
        {description && (
          <p className="text-text-secondary mt-3 text-sm leading-[22px] break-words whitespace-pre-line">
            {description}
          </p>
        )}
      </div>
    </article>
  );
};

export type ExperienceSectionProps = {
  items: ExperienceItem[];
};

export const ExperienceSection = ({ items }: ExperienceSectionProps) => {
  return (
    // Items sit 28px apart without dividers (Design Hub, #1006).
    <section className="flex flex-col gap-7">
      {items.map((item, idx) => (
        <ExperienceItemCard key={idx} {...item} />
      ))}
    </section>
  );
};

export type WorkExperienceSectionProps = {
  workExperiences?: WorkExperienceMetadata[];
  industries?: ReadonlyArray<{ subject_group: string; subject: string }>;
  industryLabelByCode?: ReadonlyMap<string, string>;
};

export const WorkExperienceSection = ({
  workExperiences,
  industries,
  industryLabelByCode,
}: WorkExperienceSectionProps) => {
  const resolvedIndustryMap = React.useMemo(() => {
    if (industryLabelByCode) return industryLabelByCode;
    if (!industries?.length) return undefined;
    return new Map(
      industries.map((item) => [item.subject_group, item.subject])
    );
  }, [industries, industryLabelByCode]);

  const workExperienceItems: ExperienceItem[] = (workExperiences ?? []).map(
    (experience) => {
      const locLabel = experience.job_location
        ? resolveLocationLabel(experience.job_location, 'zh_TW')
        : '';
      const rawIndustry = experience.industry?.trim() ?? '';
      const industryLabel = rawIndustry
        ? (resolvedIndustryMap?.get(rawIndustry) ?? rawIndustry)
        : '';
      const metaParts = [experience.company, locLabel, industryLabel]
        .map((s) => s?.trim())
        .filter(Boolean);

      return {
        title: experience.job ?? '',
        subtitle: metaParts.join(' · '),
        description: experience.description ?? '',
        startDate: experience.job_period_start ?? '',
        endDate: experience.job_period_end ?? '',
        icon: <BriefcaseBusiness className="size-5" />,
      };
    }
  );

  return <ExperienceSection items={workExperienceItems} />;
};

export type EducationSectionProps = {
  educations?: EducationExperienceMetadata[];
};

export const EducationSection = ({ educations }: EducationSectionProps) => {
  const educationItems: ExperienceItem[] = (educations ?? []).map(
    (education) => ({
      title: education.school ?? '',
      subtitle: education.subject ?? '',
      startDate: education.education_period_start ?? '',
      endDate: education.education_period_end ?? '',
      icon: <GraduationCap className="size-5" />,
    })
  );

  return <ExperienceSection items={educationItems} />;
};
