import { CircleUserRoundIcon, SettingsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSettingsDialog } from "./SettingsDialog"

/**
 * The profile icon at the end of the top bar. ruedi has no sign-in yet, so there is no
 * profile behind it: for now it only opens the settings.
 */
export function ProfileMenu() {
  const [, setSettingsOpen] = useSettingsDialog()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Profile"
            className="rounded-full text-muted-foreground"
          />
        }
      >
        <CircleUserRoundIcon className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
          <SettingsIcon />
          Settings
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
