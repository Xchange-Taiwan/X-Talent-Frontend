'use client';

import React from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useSectionLayout } from '@/components/form-layout/sectionLayout';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  SOCIAL_PLATFORM_KEYS,
  type SocialPlatformKey,
} from '@/lib/profile/socialLinks';
import { cn } from '@/lib/utils';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import { platformLabelMap } from '../social-links/platformLabelMap';
import { EDITOR_FIELD_LABEL_CLASSES } from './editorLayout';
import { Section } from './Section';
import { LINKS_SECTION_TITLE } from './sectionTitles';

const SOCIAL_LINKS = SOCIAL_PLATFORM_KEYS.map((platform) => ({
  platform,
  label: platformLabelMap[platform].label,
  placeholder: platformLabelMap[platform].placeholder,
  icon: platformLabelMap[platform].icon,
}));

interface Props {
  id?: string;
  form: UseFormReturn<ProfileFormValues>;
  /**
   * Platforms collected elsewhere in the same flow (e.g. LinkedIn on step 1
   * of the first-time mentor wizard, #992) so they are not asked twice.
   */
  excludePlatforms?: readonly SocialPlatformKey[];
  className?: string;
}

export const LinksSection = ({
  id = 'links',
  form,
  excludePlatforms,
  className,
}: Props) => {
  // Inside a multi-step page, follow #984 v25 spacing (12/16px label to
  // field, 24px between fields); the profile editor keeps its layout.
  const { stacked } = useSectionLayout();
  const visibleLinks = excludePlatforms?.length
    ? SOCIAL_LINKS.filter(
        ({ platform }) => !excludePlatforms.includes(platform)
      )
    : SOCIAL_LINKS;

  return (
    <Section
      id={id}
      title={LINKS_SECTION_TITLE}
      optional
      variant="option-a"
      className={className}
    >
      <div className={cn('grid grid-cols-1', stacked ? 'gap-6' : 'gap-5')}>
        {visibleLinks.map(({ platform, label, placeholder, icon }) => (
          <FormField
            key={platform}
            control={form.control}
            name={`links.${platform}`}
            render={({ field }) => (
              <FormItem
                className={
                  stacked
                    ? 'flex flex-col gap-3 space-y-0 sm:gap-4'
                    : 'space-y-2'
                }
              >
                <FormLabel
                  className={
                    stacked
                      ? 'text-text-primary text-sm font-medium'
                      : EDITOR_FIELD_LABEL_CLASSES
                  }
                >
                  {label}
                </FormLabel>
                <div className="-m-0.5 flex items-center p-0.5">
                  <div
                    aria-hidden="true"
                    className="mr-3 flex size-5 shrink-0 items-center justify-center"
                  >
                    {icon}
                  </div>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={placeholder}
                      className="min-h-[44px] rounded-lg focus-visible:ring-offset-0"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                    />
                  </FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </Section>
  );
};
