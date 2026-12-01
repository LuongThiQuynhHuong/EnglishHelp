import {
  BookOutlined,
  HomeOutlined,
  ReadOutlined,
  SearchOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import type { ResourceProps } from '@refinedev/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { ROUTES, VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';

/**
 * Refine resources = the main navigation (array order = menu order:
 * Home, Vocabulary, Review, Search, Settings).
 *
 * Only `vocabularies` is a CRUD resource backed by the data provider (its name matches the API
 * path; its routes let Refine redirect after create/edit). The others are menu-only pages.
 * Labels are translated here, and the array is rebuilt when the language changes (Refine
 * deep-compares the `resources` prop), so the menu switches language immediately.
 */
export function useAppResources(): ResourceProps[] {
  const { t } = useTranslation();

  return useMemo(
    () => [
      {
        name: 'home',
        list: ROUTES.home,
        meta: { label: t('navigation.home'), icon: <HomeOutlined /> },
      },
      {
        name: VOCABULARY_RESOURCE,
        list: VOCABULARY_ROUTES.list,
        create: VOCABULARY_ROUTES.create,
        show: VOCABULARY_ROUTES.showPattern,
        edit: VOCABULARY_ROUTES.editPattern,
        meta: { label: t('navigation.vocabulary'), icon: <BookOutlined /> },
      },
      {
        name: 'review',
        list: ROUTES.review,
        meta: { label: t('navigation.review'), icon: <ReadOutlined /> },
      },
      {
        name: 'search',
        list: ROUTES.search,
        meta: { label: t('navigation.search'), icon: <SearchOutlined /> },
      },
      {
        name: 'settings',
        list: ROUTES.settings,
        meta: { label: t('navigation.settings'), icon: <SettingOutlined /> },
      },
    ],
    [t],
  );
}
