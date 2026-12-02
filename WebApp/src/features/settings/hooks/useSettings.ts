import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';

import { getSettings, updateSettings, type SettingsUpdate } from '../api/settingsApi.ts';

/** The backend settings (language, review group size), shared by the whole app. */
export function useSettings() {
  return useQuery({
    queryKey: QUERY_KEYS.settings,
    queryFn: ({ signal }) => getSettings(signal),
  });
}

/**
 * Saves settings. On success the cache is replaced with the server's answer, which is what
 * switches the UI language (SettingsLanguageSync follows the cached value). On failure nothing
 * changes locally, so the previous language and size stay in effect.
 */
export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: SettingsUpdate) => updateSettings(update),
    onSuccess: (settings, update) => {
      queryClient.setQueryData(QUERY_KEYS.settings, settings);
      // A new group size recalculates the review groups.
      if (update.reviewGroupSize !== undefined) {
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviewOptions });
      }
    },
  });
}
