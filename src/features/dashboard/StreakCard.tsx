import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/Button'
import { InfoIcon } from '@/components/InfoIcon'
import { Modal } from '@/components/Modal'
import type { WeeklyStreak } from '@/lib/weeklyStreak'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

type DayState = 'logged' | 'missed' | 'today' | 'upcoming'

const DAY_LABELS: Record<DayState, string> = {
  logged: 'logged',
  missed: 'missed',
  today: 'today, not logged yet',
  upcoming: 'to come',
}

function CheckIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 7.6 5.7 10.8 11.5 4" />
    </svg>
  )
}

function CrossIcon() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M2 2 8 8M8 2 2 8" />
    </svg>
  )
}

export function StreakCard({ streak }: { streak: WeeklyStreak }) {
  const { weeks, goal, days, today } = streak
  const done = days.filter(Boolean).length
  const toGo = goal - done
  const met = toGo <= 0
  const daysLeft = 7 - today - (days[today] ? 1 : 0)
  // Every remaining day is needed, starting today, and there is a streak to lose
  const atRisk = weeks > 0 && !met && !days[today] && toGo === daysLeft

  const status = met
    ? 'Goal met'
    : atRisk
      ? 'Train today'
      : toGo > daysLeft
        ? `${done} of ${goal}`
        : `${toGo} to go`

  const dayState = (i: number): DayState =>
    days[i] ? 'logged' : i === today ? 'today' : i < today ? 'missed' : 'upcoming'

  const barClass: Record<DayState, string> = {
    logged: 'bg-accent-deep text-white',
    missed: 'bg-border/70 text-text-secondary/70',
    today: `border-2 ${atRisk ? 'border-danger' : 'border-accent-deep'}`,
    upcoming: 'border-[1.5px] border-border/70',
  }

  return (
    <section
      aria-label="Streak"
      className="grid min-h-[148px] grid-cols-[25%_1fr] overflow-hidden rounded-2xl border border-border bg-[color-mix(in_srgb,var(--color-text)_5%,var(--color-surface-secondary))] shadow-sm"
    >
      <div className="relative flex min-w-0 flex-col items-center justify-center gap-2 pt-6">
        <h2 className="absolute inset-x-0 top-[17px] text-center text-[13px] font-semibold leading-5">
          Streak
        </h2>
        <p
          className={[
            'font-semibold leading-none tracking-tight tabular-nums [text-box:trim-both_cap_alphabetic]',
            weeks > 99 ? 'text-[32px]' : 'text-[40px]',
            weeks === 0 ? 'text-text-secondary' : 'text-text',
          ].join(' ')}
        >
          {weeks}
        </p>
        <p className="text-[13px] font-medium leading-none text-text-secondary [text-box:trim-both_cap_alphabetic]">
          {weeks === 1 ? 'week' : 'weeks'}
        </p>
      </div>

      <div className="-m-px flex min-w-0 flex-col justify-between gap-3.5 rounded-2xl border border-border bg-surface px-4 pb-3.5 pt-4">
        <div className="flex items-center justify-between text-[13px] leading-5">
          <h3 className="font-semibold">This week</h3>
          <div className="flex items-center">
            <StreakInfo goal={goal} nextGoal={streak.nextGoal} />
            <p
              className={[
                'flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
                met
                  ? 'border-accent-deep bg-accent-deep text-white'
                  : atRisk
                    ? 'border-danger text-danger'
                    : 'border-border',
              ].join(' ')}
            >
              {met && <CheckIcon size={11} />}
              {status}
            </p>
          </div>
        </div>

        <ol className="grid grid-cols-7 gap-1.5">
          {DAYS.map((day, i) => {
            const state = dayState(i)
            return (
              <li
                key={day}
                aria-label={`${day}, ${DAY_LABELS[state]}`}
                className={[
                  'flex flex-col items-center gap-1.5 text-[11px] leading-[14px]',
                  i === today ? 'font-bold text-text' : 'text-text-secondary',
                ].join(' ')}
              >
                <span
                  className={`flex h-[56px] w-full items-center justify-center rounded-lg ${barClass[state]}`}
                >
                  {state === 'logged' && <CheckIcon size={14} />}
                  {state === 'missed' && <CrossIcon />}
                </span>
                <span aria-hidden>{day[0]}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

function StreakInfo({ goal, nextGoal }: { goal: number; nextGoal: number }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const perWeek = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} a week`

  return (
    <>
      <button
        type="button"
        aria-label="About your streak and weekly goal"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        // Negative margins keep a finger-sized target without growing the row
        className="-my-3 flex h-11 w-9 shrink-0 items-center justify-center text-text-secondary transition-colors hover:text-text"
      >
        <InfoIcon size={14} className="shrink-0" />
      </button>
      {open && (
        <Modal title="Your weekly goal" onClose={() => setOpen(false)} showCloseButton>
          <div className="flex flex-col gap-3 text-sm text-text-secondary">
            <p>
              Your goal is <span className="font-medium text-text">{perWeek(goal)}</span>
              {nextGoal !== goal && <>, changing to {perWeek(nextGoal)} on Monday</>}. Your streak
              grows by one each week you reach it, so rest days won&apos;t break it.
            </p>
            <p>
              To change it, go to{' '}
              <span className="font-medium text-text">Settings → Preferences → Weekly goal</span>.
              A new goal starts the following Monday.
            </p>
          </div>
          <Button
            fullWidth
            className="mt-5"
            onClick={() => navigate('/profile/settings', { state: { section: 'weekly-goal' } })}
          >
            Change weekly goal
          </Button>
        </Modal>
      )}
    </>
  )
}
