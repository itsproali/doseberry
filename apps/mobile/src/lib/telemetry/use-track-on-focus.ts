import type { AnalyticsEvent, AnalyticsProps } from '@doseberry/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import { analytics } from './analytics';

/** Tracks an allowlisted event each time the screen comes into focus. */
export function useTrackOnFocus<E extends AnalyticsEvent>(event: E, props: AnalyticsProps<E>) {
  const latest = useRef(props);
  latest.current = props;
  useFocusEffect(
    useCallback(() => {
      (analytics.track as (e: AnalyticsEvent, p: unknown) => void)(event, latest.current);
    }, [event]),
  );
}
