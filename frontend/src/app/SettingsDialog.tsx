import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useParamDialog } from "./McpDialog"

/** The search parameter that opens the dialog, so it can be linked to and Back closes it. */
export const SETTINGS_PARAM = "settings"

/** Opens and closes the settings dialog over whatever screen is showing. */
export function useSettingsDialog() {
  return useParamDialog(SETTINGS_PARAM)
}

/** The settings of the person using Ruedi. Opened from the profile menu; rendered once, by the top bar. */
export function SettingsDialog() {
  const [open, setOpen] = useSettingsDialog()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>
        <Appearance />
      </DialogContent>
    </Dialog>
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
    <section
      aria-labelledby="appearance-heading"
      className="grid max-w-xl gap-3"
    >
      <div>
        <h2 id="appearance-heading" className="font-medium">
          Appearance
        </h2>
        <p className="text-sm text-muted-foreground">
          System follows your device. The choice is kept in this browser.
        </p>
      </div>
      <RadioGroup
        aria-labelledby="appearance-heading"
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
    </section>
  )
}
