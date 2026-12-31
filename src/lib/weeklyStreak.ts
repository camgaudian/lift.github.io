import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek, subWeeks } from 'date-fns'

/**
 * Weekly goal streaks: consecutive weeks (Monday to Sunday) in which the user
 * trained on at least `goal` distinct days. Mirrors 015_weekly_streaks.sql.
 */

export const DEFAULT_WEEKLY_GOAL = 3

export interface WeeklyGoal {
  /** Monday the goal applies from, as yyyy-MM-dd */
  effective_week: string
  goal: number
}

export interface WeeklyStreak {
  /** Weeks in a row, including this one once its goal is met */
  weeks: number
  /** This week's goal */
  goal: number
  /** Goal from next Monday on */
  nextGoal: number
  /** Whether each day of this week has a workout, Monday first */
  days: boolean[]
  /** Index of today in `days` */
  today: number
}

type CompletedAt = string | null | undefined

const dayKey = (date: Date) => format(date, 'yyyy-MM-dd')

export function weekStart(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 })
}

export function goalForWeek(goals: WeeklyGoal[], week: string): number {
  let current: WeeklyGoal | null = null
  for (const entry of goals) {
    if (entry.effective_week > week) continue
    if (!current || entry.effective_week > current.effective_week) current = entry
  }
  return current?.goal ?? DEFAULT_WEEKLY_GOAL
}

/** Mondays (yyyy-MM-dd) of every week that met its goal. */
export function computeMetWeeks(completedAts: CompletedAt[], goals: WeeklyGoal[]): Set<string> {
  const daysByWeek = new Map<string, Set<string>>()
  for (const iso of completedAts) {
    if (!iso) continue
    const date = parseISO(iso)
    const week = dayKey(weekStart(date))
    const days = daysByWeek.get(week) ?? new Set<string>()
    daysByWeek.set(week, days.add(dayKey(date)))
  }

  const met = new Set<string>()
  for (const [week, days] of daysByWeek) {
    if (days.size >= goalForWeek(goals, week)) met.add(week)
  }
  return met
}

export function computeWeeklyStreak(
  completedAts: CompletedAt[],
  goals: WeeklyGoal[],
  now = new Date(),
): WeeklyStreak {
  const met = computeMetWeeks(completedAts, goals)
  const thisWeek = weekStart(now)

  // The running week never breaks a streak, so start from last week if it isn't met yet
  let week = met.has(dayKey(thisWeek)) ? thisWeek : subWeeks(thisWeek, 1)
  let weeks = 0
  while (met.has(dayKey(week))) {
    weeks++
    week = subWeeks(week, 1)
  }

  const trained = new Set(
    completedAts.filter((iso): iso is string => Boolean(iso)).map((iso) => dayKey(parseISO(iso))),
  )

  return {
    weeks,
    goal: goalForWeek(goals, dayKey(thisWeek)),
    nextGoal: goalForWeek(goals, dayKey(addDays(thisWeek, 7))),
    days: Array.from({ length: 7 }, (_, i) => trained.has(dayKey(addDays(thisWeek, i)))),
    today: differenceInCalendarDays(now, thisWeek),
  }
}

export function computeLongestWeeklyStreak(
  completedAts: CompletedAt[],
  goals: WeeklyGoal[],
): number {
  const met = computeMetWeeks(completedAts, goals)
  let longest = 0
  for (const start of met) {
    let week = parseISO(start)
    if (met.has(dayKey(subWeeks(week, 1)))) continue
    let length = 0
    while (met.has(dayKey(week))) {
      length++
      week = addDays(week, 7)
    }
    longest = Math.max(longest, length)
  }
  return longest
}
