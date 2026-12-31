# Weekly streaks (v4.7.0)

The old streak counted consecutive days, so one rest day reset it. A streak is now the number of weeks in a row in which you reach your weekly goal.

## Rules

- Weeks run Monday to Sunday in the user's timezone.
- The goal is 1 to 7 days a week, 3 by default. Workouts on the same day count once.
- The current week adds one to the streak when its goal is met. It never breaks a streak while it is still running.
- A goal change starts the following Monday. Past weeks keep the goal they had at the time.
- Existing workout history counts.
- "Longest streak" milestone tiers: 1 / 3 / 5 / 10 / 25 / 50 / 100 weeks.
- At-risk reminder: one push a week at most, between 9 and 11am local time, on the first day when every remaining day is needed. Only sent when there is a streak to lose.

## Where it lives

- `supabase/migrations/015_weekly_streaks.sql`: goals, streak functions, reminder job
- `src/lib/weeklyStreak.ts`: the same rules in the app (keep the two in sync)
- `src/features/dashboard/StreakCard.tsx`: home card and info modal
- `src/features/settings/WeeklyGoalSetting.tsx`: goal picker
- `src/features/progress/HistorySection.tsx`: shaded weeks on the calendar

The timezone is stored in `streak_reminder_state`, not `profiles`, because friends can read each other's profile rows.

## Set aside for later

Freeze tokens, planned rest weeks, partial-credit history, consistency %, active-weeks total, comeback badge.
