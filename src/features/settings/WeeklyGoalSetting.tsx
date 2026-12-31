import { useEffect, useRef, useState } from 'react'
import { addDays, format } from 'date-fns'
import { Card } from '@/components/Card'
import { Select } from '@/components/Select'
import { fetchWeeklyGoals, setWeeklyGoal } from '@/lib/streakApi'
import { computeWeeklyStreak, weekStart } from '@/lib/weeklyStreak'

const perWeek = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} a week`

export function WeeklyGoalSetting({
  chevron,
  defaultOpen,
}: {
  chevron: React.ReactNode
  defaultOpen: boolean
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [goal, setGoal] = useState<number | null>(null)
  const [nextGoal, setNextGoal] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchWeeklyGoals()
      .then((goals) => {
        const current = computeWeeklyStreak([], goals)
        setGoal(current.goal)
        setNextGoal(current.nextGoal)
      })
      .catch(() => setError('Could not load your weekly goal.'))
  }, [])

  useEffect(() => {
    if (!defaultOpen || !ref.current) return
    ref.current.open = true
    ref.current.scrollIntoView({ block: 'center' })
  }, [defaultOpen])

  const handleChange = async (next: number) => {
    const previous = nextGoal
    setError(null)
    setNextGoal(next)
    setSaving(true)
    try {
      await setWeeklyGoal(next)
    } catch {
      setNextGoal(previous)
      setError('Could not save your weekly goal. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const pending = goal !== null && nextGoal !== null && nextGoal !== goal

  return (
    <Card padding="sm" className="p-0 overflow-hidden">
      <details ref={ref} className="smooth-details group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 select-none [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium">Weekly goal</p>
            <p className="text-xs text-text-secondary truncate">
              {goal === null ? '…' : perWeek(goal)}
              {pending && ` · ${nextGoal} from Monday`}
            </p>
          </div>
          {chevron}
        </summary>

        <div className="border-t border-border px-3.5 py-3.5">
          <Select
            label="Days per week"
            value={nextGoal ?? ''}
            disabled={nextGoal === null || saving}
            onChange={(e) => void handleChange(Number(e.target.value))}
          >
            {nextGoal === null && <option value="">…</option>}
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {perWeek(n)}
              </option>
            ))}
          </Select>
          <p className="mt-2 text-xs text-text-secondary">
            {pending
              ? `Starts Monday, ${format(addDays(weekStart(new Date()), 7), 'MMM d')}. This week's goal stays at ${goal}.`
              : 'Reach this many workout days each week to grow your streak. Changes start the following Monday.'}
          </p>
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        </div>
      </details>
    </Card>
  )
}
