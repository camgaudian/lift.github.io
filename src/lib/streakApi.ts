import { supabase } from '@/lib/supabase'
import type { WeeklyGoal } from '@/lib/weeklyStreak'

/** Error codes for a table that migration 015 has not created yet */
const MISSING_TABLE_CODES = ['42P01', 'PGRST205']

const TIMEZONE_SYNC_KEY = 'lift.streak.timezone'

export function getBrowserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

export async function fetchWeeklyGoals(): Promise<WeeklyGoal[]> {
  const { data, error } = await supabase.from('weekly_goals').select('effective_week, goal')
  if (error) {
    if (MISSING_TABLE_CODES.includes(error.code)) return []
    throw error
  }
  return data ?? []
}

/** Completion times, newest first so the API row cap can only drop the oldest. */
export async function fetchCompletedAts(): Promise<{ id: string; completed_at: string }[]> {
  const { data, error } = await supabase
    .from('workouts')
    .select('id, completed_at')
    .eq('status', 'completed')
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

/** Applies from next Monday; this week keeps the goal it started with. */
export async function setWeeklyGoal(goal: number): Promise<void> {
  const { error } = await supabase.rpc('set_weekly_goal', {
    p_goal: goal,
    p_tz: getBrowserTimezone(),
  })
  if (error) throw error
}

/** Lets the server send streak reminders in the user's morning. Best effort. */
export async function syncStreakTimezone(userId: string): Promise<void> {
  const timezone = getBrowserTimezone()
  const synced = `${userId}:${timezone}`
  try {
    if (localStorage.getItem(TIMEZONE_SYNC_KEY) === synced) return
    const { error } = await supabase.rpc('sync_streak_timezone', { p_tz: timezone })
    if (!error) localStorage.setItem(TIMEZONE_SYNC_KEY, synced)
  } catch {
    // Try again on the next load
  }
}
