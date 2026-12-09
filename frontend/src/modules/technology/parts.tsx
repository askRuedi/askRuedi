import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ChevronRightIcon, type LucideIcon } from "lucide-react"

import type { Technology } from "@/api/types"
import { cn } from "@/lib/utils"
import { useOwners, useTechnologies } from "./queries"

/** The heading of a page of the module, with what to do there on its right. */
export function PageHeader({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children?: ReactNode
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </header>
  )
}

/** One figure with its icon. With `to` it is a link to what it counts. */
export function Count({
  label,
  value,
  icon: Icon,
  tone = "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  to,
}: {
  label: string
  value?: number
  icon: LucideIcon
  tone?: string
  to?: string
}) {
  const body = (
    <>
      <span
        aria-hidden
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tone}`}
      >
        <Icon className="size-5" />
      </span>
      <div>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{value ?? "—"}</dd>
      </div>
    </>
  )
  const frame = "flex items-center gap-3 rounded-lg border bg-card p-4"
  return to ? (
    <Link
      to={to}
      className={cn(
        frame,
        "outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={frame}>{body}</div>
  )
}

/** A titled box of a page. */
export function Card({
  title,
  hint,
  className,
  children,
}: {
  title: string
  hint?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={cn("rounded-lg border bg-card p-5", className)}
    >
      <h2 className="text-base font-semibold">{title}</h2>
      {hint ? (
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      ) : null}
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** A row that leads somewhere: an icon, two lines and a chevron. Without `to` it only says. */
export function RowLink({
  to,
  icon: Icon,
  title,
  hint,
}: {
  to?: string
  icon: LucideIcon
  title: ReactNode
  hint?: ReactNode
}) {
  const body = (
    <>
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        {hint ? (
          <span className="block truncate text-xs text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </span>
    </>
  )
  return to ? (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-sm py-2.5 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {body}
      <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground" />
    </Link>
  ) : (
    <div className="flex items-center gap-3 py-2.5">{body}</div>
  )
}

/** Tabs whose choice is in the address (`to`) or in the page's own state (`onPick`). */
export function Tabs<V extends string>({
  label,
  tabs,
  active,
  to,
  onPick,
  className,
}: {
  label: string
  tabs: readonly { value: V; label: string }[]
  active: V
  to?: (value: V) => string
  onPick?: (value: V) => void
  className?: string
}) {
  const look = (value: V) =>
    cn(
      "-mb-px border-b-2 border-transparent pb-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
      value === active && "border-primary font-semibold text-primary"
    )
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("flex gap-6", className)}
    >
      {tabs.map((tab) =>
        to ? (
          <Link
            key={tab.value}
            role="tab"
            aria-selected={tab.value === active}
            to={to(tab.value)}
            className={look(tab.value)}
          >
            {tab.label}
          </Link>
        ) : (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={tab.value === active}
            onClick={() => onPick?.(tab.value)}
            className={look(tab.value)}
          >
            {tab.label}
          </button>
        )
      )}
    </div>
  )
}

/**
 * The catalogue and the owners together, or what to show while they are not there. Every
 * page that counts usage starts with this.
 */
export function useUsageData(workspace: string) {
  const technologies = useTechnologies(workspace)
  const owners = useOwners(workspace)
  const error = technologies.error ?? owners.error
  const data =
    technologies.data && owners.data
      ? { technologies: technologies.data, owners: owners.data }
      : undefined
  return {
    data,
    /** Shown in place of the page until there is data. */
    waiting: data ? null : error ? (
      <p role="alert" className="px-6 py-4 text-sm text-destructive">
        The technologies could not be loaded: {error.message}
      </p>
    ) : (
      <p className="px-6 py-4 text-sm text-muted-foreground">Loading…</p>
    ),
  }
}

export const byId = (technologies: Technology[]) =>
  new Map(technologies.map((t) => [t.id, t]))
