import { createRouter, createWebHashHistory } from 'vue-router'
import BadgeRail from '@/views/BadgeRail.vue'
import BadgeView from '@/views/BadgeView.vue'
import BandRail from '@/views/BandRail.vue'
import BandView from '@/views/BandView.vue'
import ExtractRail from '@/views/ExtractRail.vue'
import ExtractView from '@/views/ExtractView.vue'
import FlattenRail from '@/views/FlattenRail.vue'
import FlattenView from '@/views/FlattenView.vue'
import SettingsRail from '@/views/SettingsRail.vue'
import SettingsView from '@/views/SettingsView.vue'

/**
 * Each destination is a pair: the work column and the control rail beside it.
 * Named views keep both halves of a workspace in the route table instead of
 * teleporting rail content across the tree.
 */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/badge' },
    {
      path: '/flatten',
      name: 'flatten',
      meta: { label: 'flatten' },
      components: { default: FlattenView, rail: FlattenRail },
    },
    {
      path: '/extract',
      name: 'extract',
      meta: { label: 'extract' },
      components: { default: ExtractView, rail: ExtractRail },
    },
    {
      path: '/badge',
      name: 'badge',
      meta: { label: 'badge' },
      components: { default: BadgeView, rail: BadgeRail },
    },
    {
      path: '/band',
      name: 'band',
      meta: { label: 'band' },
      components: { default: BandView, rail: BandRail },
    },
    {
      path: '/settings',
      name: 'settings',
      meta: { label: 'settings' },
      components: { default: SettingsView, rail: SettingsRail },
    },
    { path: '/:pathMatch(.*)*', redirect: '/badge' },
  ],
})

export const TABS = [
  { value: 'flatten', label: 'flatten' },
  { value: 'extract', label: 'extract' },
  { value: 'badge', label: 'badge' },
  { value: 'band', label: 'band' },
  { value: 'settings', label: 'settings' },
]
