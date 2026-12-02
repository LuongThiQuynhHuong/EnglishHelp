import type { Language } from '@/config/constants.ts';
import { apiRequest } from '@/shared/api/httpClient.ts';

/** GET / PATCH /settings (Backend/AI/Features/settings.md). */
export interface Settings {
  language: Language;
  reviewGroupSize: number;
  updatedAt: string;
}

export type SettingsUpdate = Partial<Pick<Settings, 'language' | 'reviewGroupSize'>>;

export async function getSettings(signal?: AbortSignal): Promise<Settings> {
  return (await apiRequest<Settings>('/settings', { signal })).data;
}

export async function updateSettings(update: SettingsUpdate): Promise<Settings> {
  return (await apiRequest<Settings>('/settings', { method: 'PATCH', body: update })).data;
}
