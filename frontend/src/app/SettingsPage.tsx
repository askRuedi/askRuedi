import type { ReactNode } from "react"
import { NavLink } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  HardDriveIcon,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react"

import { api } from "@/api/client"
import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"
import { TopBar } from "./AppShell"

/**
 * The pages of the settings, in the groups of their left pane. Personal settings are kept
 * in this browser; application settings belong to the deployment and are shown as they are.
 */
const SECTIONS: {
  group: string
  pages: { to: string; label: string; icon: LucideIcon }[]
}[] = [
  {
    group: "Personal",
    pages: [{ to: "/settings", label: "Appearance", icon: PaletteIcon }],
  },
  {
    group: "Application",
    pages: [
      { to: "/settings/storage", label: "File storage", icon: HardDriveIcon },
    ],
  },
]

export type SettingsSection = "appearance" | "storage"

/** The settings: a pane to pick a page from, and the page. At /settings and below. */
export function SettingsPage({ section }: { section: SettingsSection }) {
  return (
    <div className="flex h-svh flex-col">
      <TopBar />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav
          aria-label="Settings"
          className="shrink-0 border-b p-3 md:w-64 md:border-r md:border-b-0"
        >
          <p className="px-2 pb-2 text-lg font-semibold tracking-tight">
            Settings
          </p>
          {SECTIONS.map(({ group, pages }) => (
            <div key={group} className="pb-2">
              <p className="px-2 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {group}
              </p>
              {pages.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50",
                      isActive && "bg-primary/10 font-semibold text-primary"
                    )
                  }
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <main className="min-h-0 flex-1 overflow-y-auto bg-muted/20 px-6 py-5">
          <div className="max-w-3xl">
            {section === "storage" ? <FileStorage /> : <AppearancePage />}
          </div>
        </main>
      </div>
    </div>
  )
}

function Heading({
  group,
  title,
  hint,
}: {
  group: string
  title: string
  hint: string
}) {
  return (
    <header className="pb-5">
      <p className="text-xs text-muted-foreground">Settings / {group}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
    </header>
  )
}

function Panel({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: ReactNode
}) {
  const id = `settings-${title.toLowerCase().replace(/\W+/g, "-")}`
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 rounded-lg border bg-card p-5"
    >
      <div>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  )
}

function AppearancePage() {
  return (
    <>
      <Heading
        group="Personal"
        title="Appearance"
        hint="How askRuedi looks for you."
      />
      <Panel title="Colour mode" hint="Your own setting · kept in this browser">
        <Appearance />
      </Panel>
    </>
  )
}

const MODES = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

/** Light, dark, or whatever the system uses. The admin's toggle changes the same setting. */
export function Appearance() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="grid gap-2">
      <RadioGroup
        aria-label="Colour mode"
        value={theme}
        onValueChange={(value) => setTheme(value as typeof theme)}
        className="sm:grid-cols-3"
      >
        {MODES.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium hover:bg-muted/50 has-data-checked:border-primary has-data-checked:bg-primary/5"
          >
            <RadioGroupItem value={value} aria-label={label} />
            <Icon aria-hidden className="size-4 text-muted-foreground" />
            {label}
          </label>
        ))}
      </RadioGroup>
      <p className="text-xs text-muted-foreground">
        System follows your device. The choice applies at once.
      </p>
    </div>
  )
}

const STORAGE = ["admin", "storage"] as const

/**
 * Where this deployment keeps uploaded files. It is shown, and can be tested, but not
 * changed here: the directory is set where askRuedi is deployed and read when it starts.
 */
function FileStorage() {
  const client = useQueryClient()
  const storage = useQuery({ queryKey: STORAGE, queryFn: api.storage.get })
  const test = useMutation({
    mutationFn: api.storage.test,
    onSuccess: (info) => client.setQueryData(STORAGE, info),
  })
  const info = storage.data
  return (
    <>
      <Heading
        group="Application"
        title="File storage"
        hint="Where askRuedi stores uploaded files, such as technology icons."
      />
      <Panel
        title="Storage provider"
        hint="Application-wide · set where askRuedi is deployed, not here"
      >
        {storage.isPending ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : storage.isError ? (
          <p role="alert" className="text-sm text-destructive">
            The storage settings could not be loaded: {storage.error.message}
          </p>
        ) : info ? (
          <>
            <div className="grid gap-1.5">
              <p className="text-sm font-semibold">Provider</p>
              <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
                Local filesystem
                <Badge variant="outline">Only provider</Badge>
              </div>
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="storage-root" className="text-sm font-semibold">
                Data directory
              </label>
              <Input
                id="storage-root"
                readOnly
                value={info.configuredRoot}
                aria-describedby="storage-root-hint"
                className="bg-muted/40 font-mono"
              />
              <p
                id="storage-root-hint"
                className="text-xs text-muted-foreground"
              >
                Read-only here. Set it with the environment variable{" "}
                <code className="font-mono">RUEDI_STORAGE_LOCAL_ROOT</code> or{" "}
                <code className="font-mono">ruedi.storage.local.root</code> in
                the yml file, then restart. A relative path starts where the
                server process was started. Default:{" "}
                <code className="font-mono">./ruedi-data</code>.
              </p>
            </div>
            <div className="grid gap-2 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Effective configuration</p>
                <Badge variant="outline">Deployment scoped</Badge>
              </div>
              <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_1fr]">
                <dt className="text-muted-foreground">Directory in use</dt>
                <dd className="font-mono break-all">{info.root}</dd>
                <dt className="text-muted-foreground">State</dt>
                <dd
                  className={cn(
                    "flex items-start gap-1.5",
                    !info.usable && "text-destructive"
                  )}
                >
                  {info.usable ? (
                    <>
                      <CircleCheckIcon
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                      Usable: a file could be written, read and removed
                    </>
                  ) : (
                    <>
                      <CircleAlertIcon
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0"
                      />
                      <span>
                        Not usable: uploads are refused until this is put right.{" "}
                        {info.problem}
                      </span>
                    </>
                  )}
                </dd>
                <dt className="text-muted-foreground">Stored files</dt>
                <dd>
                  {info.files}
                  {info.missing > 0 ? (
                    <span className="text-destructive">
                      {" "}
                      · {info.missing} recorded but not found in this directory.
                      Was the directory changed without moving its files?
                    </span>
                  ) : null}
                </dd>
              </dl>
            </div>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-sm font-semibold">
                Before changing the directory
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use a persistent volume and back it up together with the
                database. If files already exist, stop askRuedi, move the whole
                directory to the new place, change the setting and start again;
                files are not moved for you. Several instances need one shared
                directory.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={test.isPending}
                onClick={() => test.mutate()}
              >
                {test.isPending ? "Testing…" : "Test configuration"}
              </Button>
              <p role="status" className="text-sm">
                {test.isError
                  ? `The test could not be run: ${test.error.message}`
                  : test.isSuccess
                    ? test.data.usable
                      ? "Tested just now: the directory works."
                      : "Tested just now: the directory cannot be used."
                    : null}
              </p>
            </div>
          </>
        ) : null}
      </Panel>
    </>
  )
}
