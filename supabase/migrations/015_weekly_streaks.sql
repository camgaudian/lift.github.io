-- Lift: Weekly goal streaks (apply in Supabase SQL editor)
--
-- A streak is now the number of consecutive weeks (Monday to Sunday) in which
-- the user trained on at least as many distinct days as their weekly goal.
-- The client mirrors these rules in src/lib/weeklyStreak.ts; keep them in sync.
--
-- get_workout_streak / get_longest_streak_days and their JSON keys stay in
-- place so app builds that are still cached keep working.

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

-- One row per goal change. A goal applies from effective_week (a Monday) until
-- the next row. Weeks before the first row use the default goal of 3.
CREATE TABLE IF NOT EXISTS public.weekly_goals (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  effective_week DATE NOT NULL CHECK (EXTRACT(ISODOW FROM effective_week) = 1),
  goal SMALLINT NOT NULL CHECK (goal BETWEEN 1 AND 7),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, effective_week)
);

ALTER TABLE public.weekly_goals ENABLE ROW LEVEL SECURITY;

-- Read-only for clients: writes go through set_weekly_goal so a goal can never
-- be changed for the current week or a past one.
DROP POLICY IF EXISTS weekly_goals_select ON public.weekly_goals;
CREATE POLICY weekly_goals_select ON public.weekly_goals
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Kept out of profiles because friends can read each other's profile rows, and
-- a timezone gives away a rough location. No policies: server-side only.
CREATE TABLE IF NOT EXISTS public.streak_reminder_state (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL,
  last_sent_week DATE
);

ALTER TABLE public.streak_reminder_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS push_streak_reminder BOOLEAN NOT NULL DEFAULT true;

-- ---------------------------------------------------------------------------
-- Streak helpers (internal: callers must check access first)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.weekly_goal_for(p_user_id UUID, p_week DATE)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT g.goal
      FROM public.weekly_goals g
      WHERE g.user_id = p_user_id AND g.effective_week <= p_week
      ORDER BY g.effective_week DESC
      LIMIT 1
    ),
    3
  )::integer;
$$;

-- Every run of consecutive weeks that met their goal
CREATE OR REPLACE FUNCTION public.weekly_streak_runs(p_user_id UUID, p_tz TEXT)
RETURNS TABLE(last_week DATE, weeks INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH days AS (
    SELECT DISTINCT (w.completed_at AT TIME ZONE p_tz)::date AS d
    FROM public.workouts w
    WHERE w.user_id = p_user_id
      AND w.status = 'completed'
      AND w.completed_at IS NOT NULL
  ),
  met AS (
    SELECT date_trunc('week', d)::date AS week
    FROM days
    GROUP BY 1
    HAVING COUNT(*) >= public.weekly_goal_for(p_user_id, date_trunc('week', MIN(d))::date)
  ),
  grouped AS (
    SELECT week, week - (ROW_NUMBER() OVER (ORDER BY week) * 7)::integer AS grp
    FROM met
  )
  SELECT MAX(week), COUNT(*)::integer
  FROM grouped
  GROUP BY grp;
$$;

CREATE OR REPLACE FUNCTION public.get_longest_streak_weeks(p_user_id UUID, p_tz TEXT DEFAULT 'UTC')
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(MAX(weeks), 0)::integer
  FROM public.weekly_streak_runs(p_user_id, p_tz);
$$;

-- The running week only counts once its goal is met, and never breaks a streak.
CREATE OR REPLACE FUNCTION public.get_current_streak_weeks(
  p_user_id UUID,
  p_tz TEXT DEFAULT 'UTC',
  p_now TIMESTAMPTZ DEFAULT now()
)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(MAX(weeks), 0)::integer
  FROM public.weekly_streak_runs(p_user_id, p_tz)
  WHERE last_week >= date_trunc('week', p_now AT TIME ZONE p_tz)::date - 7;
$$;

REVOKE ALL ON FUNCTION public.weekly_goal_for(UUID, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.weekly_streak_runs(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_longest_streak_weeks(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_current_streak_weeks(UUID, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Client RPCs
-- ---------------------------------------------------------------------------

-- Takes effect next Monday in the caller's timezone.
CREATE OR REPLACE FUNCTION public.set_weekly_goal(p_goal INTEGER, p_tz TEXT DEFAULT 'UTC')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_goal IS NULL OR p_goal < 1 OR p_goal > 7 THEN
    RAISE EXCEPTION 'Weekly goal must be between 1 and 7';
  END IF;

  INSERT INTO public.weekly_goals (user_id, effective_week, goal)
  VALUES (auth.uid(), date_trunc('week', now() AT TIME ZONE p_tz)::date + 7, p_goal)
  ON CONFLICT (user_id, effective_week) DO UPDATE SET goal = EXCLUDED.goal;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_streak_timezone(p_tz TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Raises on an unknown timezone, so the reminder job only sees valid ones
  PERFORM now() AT TIME ZONE p_tz;

  INSERT INTO public.streak_reminder_state (user_id, timezone)
  VALUES (auth.uid(), p_tz)
  ON CONFLICT (user_id) DO UPDATE SET timezone = EXCLUDED.timezone;
END;
$$;

REVOKE ALL ON FUNCTION public.set_weekly_goal(INTEGER, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sync_streak_timezone(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_weekly_goal(INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_streak_timezone(TEXT) TO authenticated;

-- Same as 004, plus longest_streak_weeks
CREATE OR REPLACE FUNCTION public.get_user_milestone_stats(p_user_id uuid, p_tz TEXT DEFAULT 'UTC')
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.can_view_user_milestones(p_user_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN json_build_object(
    'cumulative_volume_lb', (
      SELECT COALESCE(SUM(
        ss.reps * (ss.weight_lb + COALESCE(ss.added_weight_lb, 0))
      ), 0)
      FROM public.strength_sets ss
      JOIN public.workout_exercises we ON we.id = ss.workout_exercise_id
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE w.user_id = p_user_id
        AND w.status = 'completed'
        AND NOT ss.is_warmup
    ),
    'total_workouts', (
      SELECT COUNT(*)
      FROM public.workouts w
      WHERE w.user_id = p_user_id AND w.status = 'completed'
    ),
    'total_sets', (
      SELECT COUNT(*)
      FROM public.strength_sets ss
      JOIN public.workout_exercises we ON we.id = ss.workout_exercise_id
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE w.user_id = p_user_id AND w.status = 'completed' AND NOT ss.is_warmup
    ),
    'total_reps', (
      SELECT COALESCE(SUM(ss.reps), 0)
      FROM public.strength_sets ss
      JOIN public.workout_exercises we ON we.id = ss.workout_exercise_id
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE w.user_id = p_user_id AND w.status = 'completed' AND NOT ss.is_warmup
    ),
    'total_cardio_seconds', (
      SELECT COALESCE(SUM(ce.duration_seconds), 0)
      FROM public.cardio_entries ce
      JOIN public.workout_exercises we ON we.id = ce.workout_exercise_id
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE w.user_id = p_user_id AND w.status = 'completed'
    ),
    'longest_streak_days', public.get_longest_streak_days(p_user_id, p_tz),
    'longest_streak_weeks', public.get_longest_streak_weeks(p_user_id, p_tz)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Cron: at-risk streak reminder
-- ---------------------------------------------------------------------------

-- At most once a week, in the morning (local time) of the first day on which
-- the user has to train every remaining day to meet their goal.
CREATE OR REPLACE FUNCTION public.dispatch_streak_reminders(p_now TIMESTAMPTZ DEFAULT now())
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  v_today DATE;
  v_week DATE;
  v_days_left INTEGER;
  v_done INTEGER;
  v_trained_today BOOLEAN;
  v_needed INTEGER;
  v_streak INTEGER;
  v_count INTEGER := 0;
BEGIN
  FOR r IN
    SELECT s.user_id, s.timezone
    FROM public.streak_reminder_state s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE p.push_streak_reminder
      -- A window rather than one hour, so a missed run can catch up
      AND EXTRACT(HOUR FROM p_now AT TIME ZONE s.timezone) BETWEEN 9 AND 11
      AND s.last_sent_week IS DISTINCT FROM date_trunc('week', p_now AT TIME ZONE s.timezone)::date
      AND EXISTS (SELECT 1 FROM public.push_subscriptions ps WHERE ps.user_id = s.user_id)
    FOR UPDATE OF s SKIP LOCKED
  LOOP
    v_today := (p_now AT TIME ZONE r.timezone)::date;
    v_week := date_trunc('week', v_today)::date;
    v_days_left := 7 - (v_today - v_week);

    SELECT COUNT(DISTINCT d), COALESCE(bool_or(d = v_today), false)
      INTO v_done, v_trained_today
    FROM (
      SELECT (w.completed_at AT TIME ZONE r.timezone)::date AS d
      FROM public.workouts w
      WHERE w.user_id = r.user_id AND w.status = 'completed'
    ) days
    WHERE d BETWEEN v_week AND v_week + 6;

    v_needed := public.weekly_goal_for(r.user_id, v_week) - v_done;
    CONTINUE WHEN v_trained_today OR v_needed <= 0 OR v_needed <> v_days_left;

    v_streak := public.get_current_streak_weeks(r.user_id, r.timezone, p_now);
    CONTINUE WHEN v_streak = 0;

    UPDATE public.streak_reminder_state
    SET last_sent_week = v_week
    WHERE user_id = r.user_id;

    PERFORM public.request_push_dispatch(
      r.user_id,
      'streak_reminder',
      'Keep your streak going',
      CASE
        WHEN v_needed = 1 THEN 'Train today to keep your ' || v_streak || '-week streak.'
        ELSE 'Train every day through Sunday to keep your ' || v_streak || '-week streak.'
      END,
      '/'
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_streak_reminders(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_streak_reminders(TIMESTAMPTZ) TO postgres, service_role;

DO $outer$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'lift-streak-reminders') THEN
    PERFORM cron.unschedule('lift-streak-reminders');
  END IF;
  PERFORM cron.schedule(
    'lift-streak-reminders',
    '*/15 * * * *',
    $cron$SELECT public.dispatch_streak_reminders()$cron$
  );
EXCEPTION
  WHEN undefined_table THEN
    RAISE NOTICE 'pg_cron not available — schedule dispatch_streak_reminders manually (see SETUP.md)';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not schedule streak reminder cron: %', SQLERRM;
END;
$outer$;
