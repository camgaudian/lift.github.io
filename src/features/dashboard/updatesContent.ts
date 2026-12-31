/**
 * Edit this file when you ship updates, then bump UPDATES_POPUP_VERSION.
 * No Supabase broadcast is needed — clients show the popup when their
 * last_seen_updates_version is behind this number (see migration 011).
 *
 * Old app builds only dismiss against their own baked-in version, so they
 * cannot "consume" a newer announcement before the code update arrives.
 */

export type UpdateItemIcon =
  | 'streak'
  | 'volume'
  | 'pastWorkout'
  | 'reminder'
  | 'calendar'
  | 'milestone'

export type UpdateItem = {
  title: string
  description: string
  icon: UpdateItemIcon
  /** Extra tip shown in a highlighted callout under the description. */
  note?: string
}

/** Bump this whenever UPDATES_POPUP copy changes. */
export const UPDATES_POPUP_VERSION = 7

export const UPDATES_POPUP = {
  title: "Update 4.7: What's new?",
  main: [
    {
      icon: 'streak',
      title: 'Weekly streaks',
      description:
        'Streaks now count weeks, not days. Work out on enough days to reach your weekly goal and your streak grows by one, so rest days won’t break it. Your past workouts count too.',
      note: 'Your goal starts at 3 days a week. To change it, go to Settings → Preferences → Weekly goal. A new goal starts the following Monday.',
    },
    {
      icon: 'volume',
      title: 'See what you’ve lifted',
      description:
        'The all-time volume card on Home now compares your total to real things, from a grand piano to a space shuttle. The bar shows how close you are to the next one.',
    },
    {
      icon: 'pastWorkout',
      title: 'Log past workouts from History',
      description: 'This has moved from Home to the History calendar.',
      note: 'Open History, tap the day you trained, then tap “Log a workout”. Enter your start and end times, then add your exercises.',
    },
  ] satisfies UpdateItem[],
  mainSectionTitle: 'Big changes',
  more: [
    {
      icon: 'calendar',
      title: 'Goal weeks on your calendar',
      description: 'Weeks when you reached your goal are shaded in History. Weeks now start on Monday.',
    },
    {
      icon: 'reminder',
      title: 'Streak reminders',
      description:
        'With push notifications on, get a heads-up when your streak is at risk. Turn it off in Settings → Push notifications.',
    },
    {
      icon: 'milestone',
      title: 'New streak milestones',
      description: 'Longest streak milestones now run from 1 week to 100 weeks.',
    },
  ] satisfies UpdateItem[],
  moreSectionTitle: 'Also in this update',
} as const
