import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { createPastWorkoutShell, fetchActiveWorkout } from '@/features/workouts/workoutApi'
import { Button } from '@/components/Button'
import { Card } from '@/components/Card'
import { Input } from '@/components/Input'
import { Modal } from '@/components/Modal'

/** Logs a past workout on `date`, the day picked in the history calendar. */
export function LogPastWorkout({ date, hasWorkouts }: { date: Date; hasWorkouts: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    fetchActiveWorkout()
      .then((w) => setActiveId(w?.id ?? null))
      .catch(() => setActiveId(null))
  }, [])

  const dayLabel = format(date, 'MMM d')

  return (
    <>
      {hasWorkouts ? (
        <Button variant="ghost" size="sm" fullWidth className="mt-2" onClick={() => setOpen(true)}>
          Log another workout for {dayLabel}
        </Button>
      ) : (
        <Card className="flex flex-col gap-3 text-center">
          <p className="text-sm text-text-secondary">No workouts on this day.</p>
          <Button variant="secondary" fullWidth onClick={() => setOpen(true)}>
            Log a workout for {dayLabel}
          </Button>
        </Card>
      )}

      {open &&
        (activeId ? (
          <Modal title="Workout in progress" onClose={() => setOpen(false)} showCloseButton>
            <p className="text-sm text-text-secondary">
              Finish or discard your current workout before logging a past one.
            </p>
            <Button
              fullWidth
              className="mt-5"
              onClick={() => navigate(`/workout/${activeId}`, { state: { navFrom: 'history' } })}
            >
              Continue workout
            </Button>
          </Modal>
        ) : (
          <PastWorkoutForm date={date} onClose={() => setOpen(false)} />
        ))}
    </>
  )
}

function PastWorkoutForm({ date, onClose }: { date: Date; onClose: () => void }) {
  const navigate = useNavigate()
  const [started, setStarted] = useState('')
  const [completed, setCompleted] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const at = (time: string) => new Date(`${format(date, 'yyyy-MM-dd')}T${time}`)
  const timeError =
    !started || !completed
      ? null
      : at(completed) <= at(started)
        ? 'The end time must be after the start time.'
        : at(completed) > new Date()
          ? 'The end time can’t be in the future.'
          : null

  const handleCreate = async () => {
    if (!started || !completed || timeError || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const w = await createPastWorkoutShell(at(started).toISOString())
      navigate(`/workout/${w.id}`, {
        state: { navFrom: 'history', pendingCompletedAt: at(completed).toISOString() },
      })
    } catch {
      setSaveError('Failed to create workout.')
      setSaving(false)
    }
  }

  const error = timeError ?? saveError

  return (
    <Modal title={`Log workout for ${format(date, 'EEE, MMM d')}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Started"
          type="time"
          value={started}
          onChange={(e) => setStarted(e.target.value)}
        />
        <Input
          label="Completed"
          type="time"
          value={completed}
          error={!!timeError}
          onChange={(e) => setCompleted(e.target.value)}
        />
      </div>
      <p aria-live="polite" className={error ? 'mt-2 text-sm text-danger' : ''}>
        {error}
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <Button
          fullWidth
          disabled={!started || !completed || !!timeError || saving}
          onClick={handleCreate}
        >
          {saving ? 'Creating…' : 'Create & add exercises'}
        </Button>
        <Button variant="secondary" fullWidth disabled={saving} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Modal>
  )
}
