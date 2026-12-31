import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useProfile } from '@/contexts/ProfileContext'
import {
  fetchActiveWorkout,
  startEmptyWorkout,
  startWorkoutFromTemplate,
} from '@/features/workouts/workoutApi'
import { fetchTemplates } from '@/features/templates/templateApi'
import { LiftWordmark } from '@/components/LiftMark'
import { Button } from '@/components/Button'
import {
  fetchFunStats,
} from '@/lib/stats'
import { StreakCard } from '@/features/dashboard/StreakCard'
import { VolumeCard } from '@/features/dashboard/VolumeCard'
import { StartWorkoutModal } from '@/features/dashboard/StartWorkoutModal'
import { UpdatesPopup } from '@/features/dashboard/UpdatesPopup'
import { UPDATES_POPUP_VERSION } from '@/features/dashboard/updatesContent'
import { fetchProfile } from '@/features/settings/profileApi'
import { InstallBanner } from '@/features/dashboard/InstallBanner'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { Skeleton, SkeletonGroup } from '@/components/Skeleton'
import { PrLeaderboardLink } from '@/components/PrLeaderboardLink'
import { useColorPopText } from '@/lib/ui'
import type { FunStats, WorkoutTemplate } from '@/lib/types'
import { useHoliday } from '@/lib/holidays'
import { CardCornerOrnament, WordmarkHat } from '@/components/HolidayDecor'

export function DashboardPage() {
  const { user } = useAuth()
  const { unit, displayName, loading: profileLoading } = useProfile()
  const usernameClass = useColorPopText('text-text-secondary')
  const holiday = useHoliday()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [stats, setStats] = useState<FunStats | null>(null)
  const [activeWorkout, setActiveWorkout] = useState<{ id: string } | null>(null)
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [showStartModal, setShowStartModal] = useState(false)
  const [startingWorkout, setStartingWorkout] = useState(false)
  const [showUpdatesPopup, setShowUpdatesPopup] = useState(false)

  useEffect(() => {
    Promise.all([
      fetchFunStats(),
      fetchActiveWorkout(),
      fetchTemplates(),
      user ? fetchProfile(user.id) : Promise.resolve(null),
    ]).then(([s, active, tmpl, profile]) => {
      setStats(s)
      setActiveWorkout(active)
      setTemplates(tmpl)
      const lastSeen = profile?.last_seen_updates_version ?? 0
      setShowUpdatesPopup(lastSeen < UPDATES_POPUP_VERSION)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [user?.id])

  useEffect(() => {
    const templateId = searchParams.get('template')
    if (!templateId || loading || activeWorkout) return

    setStartingWorkout(true)
    startWorkoutFromTemplate(templateId)
      .then((id) => navigate(`/workout/${id}`, { replace: true, state: { navFrom: 'home' } }))
      .finally(() => setStartingWorkout(false))
  }, [searchParams, loading, activeWorkout, navigate])

  const handleStart = async (templateId?: string) => {
    setShowStartModal(false)
    setStartingWorkout(true)
    try {
      const id = templateId
        ? await startWorkoutFromTemplate(templateId)
        : await startEmptyWorkout()
      navigate(`/workout/${id}`, { state: { navFrom: 'home' } })
    } finally {
      setStartingWorkout(false)
    }
  }

  if (loading) return <DashboardSkeleton />

  return (
    <div className="stagger-in center-above-nav flex min-h-full flex-col justify-center gap-5 py-6">
      <div className="flex items-center justify-between px-1">
        <h1 className="relative flex items-center">
          <LiftWordmark height={44} title="Lift" />
          {holiday && <WordmarkHat holiday={holiday} />}
        </h1>
        <div className="flex min-w-0 max-w-[50%] flex-col items-end leading-tight">
          <span className="text-lg font-semibold tracking-tight text-text">{todayLabel()}</span>
          <Link
            to="/profile"
            className={`max-w-full truncate text-sm font-medium ${usernameClass}`}
          >
            {profileLoading ? '…' : displayName ? `@${displayName}` : 'Set username'}
          </Link>
        </div>
      </div>

      <InstallBanner />

      <PrLeaderboardLink from="home" />

      <div className="flex flex-col gap-3">
        {stats && <StreakCard streak={stats.streak} />}
        <div className="relative">
          <VolumeCard volumeLb={stats?.cumulative_volume_lb ?? 0} unit={unit} />
          {holiday && <CardCornerOrnament holiday={holiday} />}
        </div>
      </div>

      {startingWorkout ? (
        <div className="flex flex-col items-center gap-3 py-4">
          <LoadingSpinner size="inline" />
          <p className="text-sm text-text-secondary">Starting workout…</p>
        </div>
      ) : activeWorkout ? (
        <Button
          fullWidth
          size="lg"
          onClick={() => navigate(`/workout/${activeWorkout.id}`, { state: { navFrom: 'home' } })}
        >
          Continue workout
        </Button>
      ) : (
        <>
          <Button fullWidth size="lg" onClick={() => setShowStartModal(true)}>
            Start workout
          </Button>
          {showStartModal && (
            <StartWorkoutModal
              templates={templates}
              onClose={() => setShowStartModal(false)}
              onStart={handleStart}
            />
          )}
        </>
      )}

      {showUpdatesPopup && user && (
        <UpdatesPopup userId={user.id} onDismissed={() => setShowUpdatesPopup(false)} />
      )}
    </div>
  )
}

/** e.g. "Thursday, Nov 12" */
function todayLabel(now = new Date()) {
  return now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

function DashboardSkeleton() {
  return (
    <SkeletonGroup className="center-above-nav flex min-h-full flex-col justify-center gap-5 py-6">
      <div className="flex items-center justify-between px-1">
        <Skeleton className="h-[44px] w-32 rounded-lg" />
        <div className="flex flex-col items-end gap-1">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-[148px] rounded-2xl" />
        <Skeleton className="h-[148px] rounded-2xl" />
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
    </SkeletonGroup>
  )
}
