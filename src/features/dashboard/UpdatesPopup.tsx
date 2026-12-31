import { useState, type ReactNode } from 'react'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/Button'
import { updateProfileSettings } from '@/features/settings/profileApi'
import {
  UPDATES_POPUP,
  UPDATES_POPUP_VERSION,
  type UpdateItem,
  type UpdateItemIcon,
} from '@/features/dashboard/updatesContent'

/** Stroke paths (24×24 viewBox) for each update glyph. */
const GLYPH_PATHS: Record<UpdateItemIcon, ReactNode> = {
  // Flame
  streak: (
    <path d="M12 2.5c.6 3.6 6.5 6 6.5 11.7a6.5 6.5 0 0 1-13 0c0-2.4 1.2-4.2 2.7-5.6.2 1.7.9 2.8 2 3.4-.5-3.5.2-6.9 1.8-9.5z" />
  ),
  // Dumbbell
  volume: <path d="M8 12h8M5 6.5v11M8 5v14M16 5v14M19 6.5v11M2 10v4M22 10v4" />,
  // Calendar with a plus
  pastWorkout: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M12 12.5v6M9 15.5h6" />
    </>
  ),
  // Calendar with a filled week
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M7 15.5h10" />
    </>
  ),
  // Bell
  reminder: (
    <path d="M6 9.5a6 6 0 0 1 12 0c0 5.5 2 7 2 7H4s2-1.5 2-7M10 20a2.2 2.2 0 0 0 4 0" />
  ),
  // Medal
  milestone: (
    <>
      <path d="M8 2l2 6M16 2l-2 6" />
      <circle cx="12" cy="14" r="6" />
      <path d="M12 11.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" />
    </>
  ),
}

function UpdateItemGlyph({ icon, size = 'md' }: { icon: UpdateItemIcon; size?: 'md' | 'sm' }) {
  const px = size === 'md' ? 20 : 16

  return (
    <span
      className={[
        'flex shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent',
        size === 'md' ? 'h-10 w-10' : 'h-8 w-8',
      ].join(' ')}
      aria-hidden
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
      >
        {GLYPH_PATHS[icon]}
      </svg>
    </span>
  )
}

function InfoIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      className="mt-0.5 shrink-0"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v6M12 7.5v.01" />
    </svg>
  )
}

function MainUpdateItem({ title, description, icon, note }: UpdateItem) {
  return (
    <li className="relative overflow-hidden rounded-xl border border-border bg-surface-secondary/60 px-3.5 py-3">
      <div className="flex gap-3">
        <UpdateItemGlyph icon={icon} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-text">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">{description}</p>
        </div>
      </div>
      {note && (
        <p className="mt-3 flex gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-medium leading-relaxed text-text">
          <span className="text-accent">
            <InfoIcon />
          </span>
          <span>{note}</span>
        </p>
      )}
    </li>
  )
}

function MoreUpdateItem({ title, description, icon }: UpdateItem) {
  return (
    <li className="rounded-xl border border-border/70 bg-surface-secondary/35 px-3.5 py-2.5">
      <div className="flex gap-2.5">
        <UpdateItemGlyph icon={icon} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug text-text">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{description}</p>
        </div>
      </div>
    </li>
  )
}

function UpdateSection({
  title,
  children,
}: {
  title?: string
  children: React.ReactNode
}) {
  return (
    <section>
      {title && (
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">
          {title}
        </h3>
      )}
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  )
}

export function UpdatesPopup({
  userId,
  onDismissed,
}: {
  userId: string
  onDismissed: () => void
}) {
  const [dismissing, setDismissing] = useState(false)

  const handleDismiss = async () => {
    if (dismissing) return
    setDismissing(true)
    try {
      await updateProfileSettings(userId, {
        last_seen_updates_version: UPDATES_POPUP_VERSION,
        show_updates_popup: false,
      })
      onDismissed()
    } catch {
      setDismissing(false)
    }
  }

  return (
    <Modal
      title={UPDATES_POPUP.title}
      onClose={() => !dismissing && void handleDismiss()}
      scrollable
      showCloseButton={false}
      bodyClassName="mt-3"
      footer={
        <div className="shrink-0 border-t border-border/80 pt-4">
          <Button
            fullWidth
            onClick={() => void handleDismiss()}
            disabled={dismissing}
          >
            {dismissing ? 'Saving…' : 'Got it!'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <UpdateSection title={UPDATES_POPUP.mainSectionTitle}>
          {UPDATES_POPUP.main.map((item) => (
            <MainUpdateItem key={item.title} {...item} />
          ))}
        </UpdateSection>

        {UPDATES_POPUP.more.length > 0 && (
          <UpdateSection title={UPDATES_POPUP.moreSectionTitle}>
            {UPDATES_POPUP.more.map((item) => (
              <MoreUpdateItem key={item.title} {...item} />
            ))}
          </UpdateSection>
        )}
      </div>
    </Modal>
  )
}
