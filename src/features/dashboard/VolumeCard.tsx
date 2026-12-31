import type { CSSProperties } from 'react'
import { getVolumeComparison } from '@/features/dashboard/volumeComparisons'
import { VOLUME_ICONS, type VolumeIconName } from '@/features/dashboard/volumeIcons'
import type { WeightUnit } from '@/lib/types'
import { lbToDisplay } from '@/lib/units'
import { useFitText } from '@/lib/useFitText'

const HEADINGS = {
  before: 'Working up to',
  within: 'About the weight of',
  past: 'More than the weight of',
}

/** At most three digits, so the total stays large on a phone: 950, 17.6k, 999k, 20.3M */
function shorten(value: number): string {
  const [scaled, suffix] =
    value >= 999_500 ? [value / 1_000_000, 'M'] : value >= 999.5 ? [value / 1_000, 'k'] : [value, '']
  const digits = suffix && scaled < 99.95 ? 1 : 0
  return `${scaled.toFixed(digits).replace(/\.0$/, '')}${suffix}`
}

function formatTotal(lb: number, unit: WeightUnit): string {
  return `${shorten(lbToDisplay(lb, unit))} ${unit === 'kg' ? 'kg' : 'lbs'}`
}

function formatToNext(lb: number, unit: WeightUnit): string {
  const value = Math.max(1, Math.ceil(lbToDisplay(lb, unit)))
  const label = unit === 'kg' ? 'kg' : value === 1 ? 'lb' : 'lbs'
  return `${shorten(value)} ${label} to next`
}

export function VolumeCard({ volumeLb, unit }: { volumeLb: number; unit: WeightUnit }) {
  const { icon, name, stage, progress, toNextLb } = getVolumeComparison(volumeLb)
  const total = formatTotal(volumeLb, unit)
  const totalRef = useFitText<HTMLParagraphElement>(total, { max: 28, min: 18 })
  const nameRef = useFitText<HTMLParagraphElement>(name, { max: 16, min: 11, lines: 2 })

  return (
    <section
      aria-label="All-time volume"
      className="@container flex h-[148px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
    >
      <div className="flex min-h-0 flex-1 items-end justify-between gap-3 px-4 pb-3.5 pt-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold leading-5">All-time volume</h2>
          <p
            ref={totalRef}
            className={`mt-1.5 whitespace-nowrap font-semibold leading-none tracking-tight tabular-nums ${
              volumeLb > 0 ? 'text-text' : 'text-text-secondary'
            }`}
          >
            {total}
          </p>
        </div>
        {toNextLb !== null && (
          <div className="w-[104px] shrink-0 pb-0.5 text-right @min-[310px]:w-[124px] @min-[340px]:w-[148px]">
            <p className="whitespace-nowrap text-[11px] leading-4 text-text-secondary @min-[310px]:text-xs @min-[340px]:text-[13px]">
              {formatToNext(toNextLb, unit)}
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-border @min-[340px]:h-2" aria-hidden>
              <div
                className="h-full rounded-full bg-accent-deep"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div
        className="relative flex h-[66px] shrink-0 items-center gap-3 overflow-hidden border-t border-border bg-[var(--strip)] px-4"
        style={STRIP_COLOR}
      >
        <VolumeIconBackdrop name={icon} />
        <VolumeIcon name={icon} />
        <div className="relative min-w-0 flex-1">
          <p className="text-xs leading-4 text-text-secondary">{HEADINGS[stage]}</p>
          <p ref={nameRef} className="mt-[3px] text-balance font-semibold leading-[1.2] tracking-[-0.01em]">
            {name}
          </p>
        </div>
      </div>
    </section>
  )
}

const STRIP_COLOR = {
  '--strip': 'color-mix(in srgb, var(--color-text) 5%, var(--color-surface-secondary))',
} as CSSProperties

/** Icon tones, with cutouts that show the given background */
const iconColors = (background: string) =>
  ({
    '--d': 'var(--color-accent-deep)',
    '--s': 'var(--color-accent-soft)',
    '--c': background,
  }) as CSSProperties

const TILE_COLORS = iconColors(
  'color-mix(in srgb, var(--color-accent-deep) 11%, var(--color-surface))',
)
const BACKDROP_COLORS = iconColors('var(--strip)')

function VolumeIcon({ name }: { name: VolumeIconName }) {
  return (
    <span
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--c)]"
      style={TILE_COLORS}
    >
      <IconArt name={name} size={34} />
    </span>
  )
}

/** The same icon, large and faint, running off the right edge */
function VolumeIconBackdrop({ name }: { name: VolumeIconName }) {
  return (
    <span
      className="pointer-events-none absolute -right-1.5 -top-1 opacity-[0.16]"
      style={BACKDROP_COLORS}
    >
      <IconArt name={name} size={96} />
    </span>
  )
}

function IconArt({ name, size }: { name: VolumeIconName; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden
      // Fixed markup from volumeIcons.ts, never user input
      dangerouslySetInnerHTML={{ __html: VOLUME_ICONS[name] }}
    />
  )
}
