'use client';

import { useSyncExternalStore } from 'react';

import {
  DEFAULT_HEADER_HEIGHT_PX,
  getFixedHeaderBottom,
} from '@/lib/ui/scrollBelowHeader';

/**
 * Shared store for the viewport y of the fixed site header's bottom edge
 * (`--header-height` + `--banner-height` on <html>, see
 * `getFixedHeaderBottom`). The announcement banner sets those variables
 * inline on <html> when it shows, resizes or is dismissed, so one
 * MutationObserver on <html> serves every consumer.
 */
let cachedBottom: number | null = null;
const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;

function read(): number {
  cachedBottom = getFixedHeaderBottom();
  return cachedBottom;
}

function onRootMutation() {
  const previous = cachedBottom;
  if (read() === previous) return;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    read();
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(onRootMutation);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style', 'class'],
      });
    }
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      observer?.disconnect();
      observer = null;
      cachedBottom = null;
    }
  };
}

function getSnapshot(): number {
  // Before the first subscription (initial render) read live.
  return cachedBottom ?? read();
}

function getServerSnapshot(): number {
  return DEFAULT_HEADER_HEIGHT_PX;
}

/**
 * Live bottom edge (px from the viewport top) of the fixed site header plus
 * the announcement banner. Re-renders when either height changes. All
 * consumers share one MutationObserver on <html>.
 */
export function useFixedHeaderBottom(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
