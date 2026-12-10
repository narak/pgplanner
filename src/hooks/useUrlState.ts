/**
 * useUrlState hook — persists filter state to the URL query string.
 *
 * Allows sharing, bookmarking, and restoring the full application state
 * (filters, sorting, mode, etc.) via the URL. Uses a base64-encoded JSON
 * blob for compactness, with graceful fallback to individual parameters.
 *
 * @param defaultValue - The initial state if no URL state exists.
 * @returns [state, setState] tuple, mirroring useState signature.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type { FilterState } from '@/types';

/** Delimiter for URL state encoding. */
const STATE_KEY = 'pg';

function encodeState(state: FilterState): string {
  try {
    const json = JSON.stringify(state);
    // Use base64 for compact URL-safe encoding
    return btoa(json);
  } catch {
    return '';
  }
}

function decodeState(encoded: string): FilterState | null {
  try {
    const json = atob(encoded);
    const state = JSON.parse(json) as FilterState & { colorScale?: string };
    delete state.colorScale; // Older bookmarks included a selectable heatmap scale.
    return state;
  } catch {
    return null;
  }
}

/**
 * Hook that manages filter state in sync with the URL query string.
 * The state is stored as a base64-encoded JSON blob under the `?pg=` parameter.
 *
 * @param defaultValue - Default state when URL has no saved state.
 * @param options - Optional callbacks for change events.
 */
export function useUrlState(
  defaultValue: FilterState,
): [FilterState, (state: Partial<FilterState> | ((prev: FilterState) => FilterState)) => void] {
  const [state, setState] = useState<FilterState>(() => {
    // Initialize from URL on first render
    if (typeof window === 'undefined') return defaultValue;

    const params = new URLSearchParams(window.location.search);
    const encoded = params.get(STATE_KEY);
    if (encoded) {
      const decoded = decodeState(encoded);
      if (decoded) return { ...defaultValue, ...decoded };
    }
    return defaultValue;
  });

  const isFirstRenderRef = useRef(true);

  // Update URL when state changes
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    if (typeof window === 'undefined') return;

    const encoded = encodeState(state);
    const url = new URL(window.location.href);

    if (encoded) {
      url.searchParams.set(STATE_KEY, encoded);
    } else {
      url.searchParams.delete(STATE_KEY);
    }

    // Use replaceState to avoid polluting history stack for filter changes
    window.history.replaceState(null, '', url.toString());
  }, [state]);

  // Listen for back/forward navigation
  const updateState = useCallback(
    (newState: Partial<FilterState> | ((prev: FilterState) => FilterState)) => {
      setState((prev) => {
        if (typeof newState === 'function') {
          return newState(prev);
        }
        return { ...prev, ...newState };
      });
    },
    [],
  );

  return [state, updateState];
}
