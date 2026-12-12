import { ArrowRightLeftIcon, DownloadIcon, UploadIcon } from "lucide-react"
import { useState } from "react"

import type { ViewDetail } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { type ImportPlan, planImport } from "./viewFile"

/** The formats a view is exported in. There are no others. */
export type ExportFormat = "json" | "svg" | "png"

const EXPORTS: { format: ExportFormat; label: string }[] = [
  { format: "json", label: "Export JSON" },
  { format: "svg", label: "Export SVG" },
  { format: "png", label: "Export PNG" },
]

/**
 * The Import / export control of the open view, in its head in both modes. Everything in
 * it is about this one diagram: Import JSON opens the dialog that asks for a file and for
 * confirmation; each export hands a file to the browser and changes nothing.
 */
export function TransferMenu({
  onImport,
  onExport,
}: {
  onImport: () => void
  onExport: (format: ExportFormat) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        <ArrowRightLeftIcon data-icon="inline-start" />
        Import / export
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Import into this diagram</DropdownMenuLabel>
          <DropdownMenuItem onClick={onImport}>
            <UploadIcon />
            Import JSON…
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Export diagram</DropdownMenuLabel>
          {EXPORTS.map((option) => (
            <DropdownMenuItem
              key={option.format}
              onClick={() => onExport(option.format)}
            >
              <DownloadIcon />
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
          JSON for round trips; SVG and PNG for documentation.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

/** What an import would do, in sentences. */
export function effectOf(plan: ImportPlan): string[] {
  const total = plan.kept + plan.added
  const changes = [
    plan.added > 0 ? `${plan.added} added` : null,
    plan.removed > 0 ? `${plan.removed} taken off` : null,
  ].filter(Boolean)
  return [
    `Replaces the layout of this diagram: ${plural(total, "element", "elements")} at the positions in the file${changes.length > 0 ? ` (${changes.join(", ")})` : ""}.`,
    plan.lines > 0
      ? `${plural(plan.lines, "relationship keeps", "relationships keep")} the connection points and routing set in the file; every other line becomes automatic.`
      : "Every line becomes automatic: the file sets no connection points or routing.",
    "Name, description and the model are not changed.",
  ]
}

/**
 * The dialog that imports a JSON export into the open view. It asks for a file, says what
 * the file is and what importing it would do to this diagram, and waits for "Import":
 * until a file that can be imported is chosen, that button is off. Cancel, the cross and
 * Escape close it with nothing changed. A file that cannot be read, or that the server
 * refuses, is said so here, and the dialog stays open for another.
 */
export function ImportDialog({
  view,
  pending,
  error,
  onImport,
  onClose,
}: {
  view: ViewDetail
  /** The import is on its way. */
  pending: boolean
  /** Why the server refused the last import, if it did. */
  error?: string
  onImport: (plan: ImportPlan, fileName: string) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<{
    name: string
    plan?: ImportPlan
    problem?: string
  } | null>(null)

  const read = async (file: File | undefined) => {
    if (!file) return setChosen(null)
    try {
      setChosen({ name: file.name, plan: planImport(await file.text(), view) })
    } catch (problem) {
      setChosen({
        name: file.name,
        problem:
          problem instanceof Error
            ? problem.message
            : "The file could not be read.",
      })
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="gap-4 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Import diagram JSON</DialogTitle>
          <DialogDescription>
            Select a JSON file to import into{" "}
            <span className="font-medium text-foreground">{view.name}</span>.
          </DialogDescription>
        </DialogHeader>
        <label className="grid gap-2 text-sm font-medium">
          JSON file
          <input
            type="file"
            accept=".json,application/json"
            className="rounded-md border p-2 text-sm font-normal file:mr-3 file:rounded file:border file:bg-muted file:px-2 file:py-1 file:text-sm"
            onChange={(event) => void read(event.target.files?.[0])}
          />
        </label>
        <section
          aria-label="Before importing"
          className="grid gap-2 border-t pt-3"
        >
          <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Before importing
          </h3>
          {chosen?.plan ? (
            <>
              <p className="text-sm">
                <span className="font-medium">{chosen.name}</span>
                {chosen.plan.from
                  ? ` · exported from “${chosen.plan.from}”`
                  : ""}
              </p>
              <ul className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">
                {effectOf(chosen.plan).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          ) : chosen?.problem ? (
            <Alert variant="destructive">
              <AlertDescription>
                <span className="font-medium">{chosen.name}</span> cannot be
                imported. {chosen.problem}
              </AlertDescription>
            </Alert>
          ) : (
            <p className="text-sm text-muted-foreground">
              Review the selected file before importing.
            </p>
          )}
          {error && chosen?.plan ? (
            <Alert variant="destructive">
              <AlertDescription>
                The import failed and nothing was changed. {error}
              </AlertDescription>
            </Alert>
          ) : null}
        </section>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!chosen?.plan || pending}
            onClick={() => chosen?.plan && onImport(chosen.plan, chosen.name)}
          >
            <UploadIcon data-icon="inline-start" />
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
