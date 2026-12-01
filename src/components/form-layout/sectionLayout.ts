'use client';

import { createContext, useContext } from 'react';

/**
 * Layout hints a container can give the form sections inside it. A narrow
 * parent such as one page of a multi-step form (#992, #993) asks sections to
 * stack (label above field, no divider) and to drop a section title that only
 * repeats the parent's own heading. Without a provider, sections keep their
 * default layout.
 *
 * Kept outside any feature folder so generic frames (StepForm) and feature
 * sections (profile/edit/Section) can both depend on it.
 */
export interface SectionLayoutOptions {
  stacked?: boolean;
  hiddenTitles?: readonly string[];
}

const SectionLayoutContext = createContext<SectionLayoutOptions>({});

export const SectionLayoutProvider = SectionLayoutContext.Provider;

export function useSectionLayout(): SectionLayoutOptions {
  return useContext(SectionLayoutContext);
}
