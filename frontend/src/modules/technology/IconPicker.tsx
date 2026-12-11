import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CheckIcon, UploadIcon } from "lucide-react"
import { useDropzone } from "react-dropzone"

import { api, isApiError } from "@/api/client"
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
import { Input } from "@/components/ui/input"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  DEVICON,
  fileSize,
  iconName,
  uploadable,
  UPLOAD_TYPES,
  whyNotUploadable,
} from "./icons"
import { TechnologyIcon } from "./TechnologyIcon"

const TABS = [
  { value: "library", label: "Library" },
  { value: "upload", label: "Upload custom" },
] as const
type Tab = (typeof TABS)[number]["value"]

const PAGE = 48

/**
 * Chooses a technology's icon: a logo of the library, or a picture of one's own. Nothing
 * changes until "Use icon"; Cancel, Escape and the close button leave the icon as it was.
 * It answers an icon reference for the form around it to save. A picture is uploaded on
 * "Use icon", not before; it becomes the technology's icon when the form is saved.
 */
export function IconPicker({
  workspace,
  name,
  icon,
  open,
  onOpenChange,
  onUse,
}: {
  workspace: string
  /** The technology's name, for the preview's initial. */
  name: string
  /** The icon it has now. */
  icon: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onUse: (icon: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose technology icon</DialogTitle>
          <DialogDescription>
            Choose a library logo or upload your own.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted with the dialog, so every opening starts from the icon as it is. */}
        {open ? (
          <Choice
            workspace={workspace}
            name={name}
            icon={icon}
            onCancel={() => onOpenChange(false)}
            onUse={(next) => {
              onUse(next)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function Choice({
  workspace,
  name,
  icon,
  onCancel,
  onUse,
}: {
  workspace: string
  name: string
  icon: string
  onCancel: () => void
  onUse: (icon: string) => void
}) {
  const [tab, setTab] = useState<Tab>("library")
  const [picked, setPicked] = useState(icon.startsWith(DEVICON) ? icon : "")
  const [pickedName, setPickedName] = useState("")
  const [file, setFile] = useState<File>()
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)

  const choose = (next: File | undefined) => {
    setProblem(next ? (whyNotUploadable(next) ?? "") : "")
    setFile(next)
  }

  const use = async () => {
    if (tab === "library") return onUse(picked)
    if (!file) return
    setSending(true)
    setProblem("")
    try {
      const uploaded = await api
        .technologies(workspace)
        .uploadIcon(await uploadable(file))
      onUse(uploaded.icon)
    } catch (error) {
      // The icon the technology has stays: nothing was handed back.
      setProblem(
        isApiError(error)
          ? (Object.values(error.fieldErrors)[0] ?? error.message)
          : error instanceof Error
            ? error.message
            : "The picture could not be uploaded."
      )
    } finally {
      setSending(false)
    }
  }

  const ready =
    tab === "library"
      ? picked !== "" && picked !== icon
      : Boolean(file) && !whyNotUploadable(file!) && !sending

  return (
    <>
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <div className="border-b">
          <TabsList variant="line" aria-label="Where the icon comes from">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="library" className="grid gap-4">
          <Library
            picked={picked}
            onPick={(next, label) => {
              setPicked(next)
              setPickedName(label)
            }}
          />
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {picked
              ? `Selected: ${pickedName || iconName(picked)}`
              : "No logo selected."}
          </p>
        </TabsContent>
        <TabsContent value="upload">
          <Upload
            name={name}
            file={file}
            problem={problem}
            sending={sending}
            onChoose={choose}
          />
        </TabsContent>
      </Tabs>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={!ready} onClick={() => void use()}>
          {sending ? "Uploading…" : "Use icon"}
        </Button>
      </DialogFooter>
    </>
  )
}

/** The library: one search box and a grid of logos, one page of them at a time. */
function Library({
  picked,
  onPick,
}: {
  picked: string
  onPick: (icon: string, name: string) => void
}) {
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  // The list follows the typing a moment behind, so each key does not ask the server.
  const q = useDeferredValue(query.trim())
  const logos = useQuery({
    queryKey: ["technology-icons", q, page],
    queryFn: () => api.icons({ q, page, size: PAGE }),
    // The page that is shown stays until the next one is there.
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  })
  const items = logos.data?.items ?? []
  const total = logos.data?.total ?? 0
  const pages = Math.ceil(total / PAGE)
  /** A step of the pagination: a link that turns the page without leaving the dialog. */
  const turn = (to: number) => ({
    href: "#",
    "aria-disabled": to < 1 || to > pages,
    className: to < 1 || to > pages ? "pointer-events-none opacity-50" : "",
    onClick: (event: MouseEvent) => {
      event.preventDefault()
      if (to >= 1 && to <= pages) setPage(to)
    },
  })

  // Arrow keys move through the grid as it is laid out; Tab leaves it.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tiles = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
    ]
    const at = tiles.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    const columns = tiles.filter(
      (tile) => tile.offsetTop === tiles[0].offsetTop
    ).length
    const step = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    }[event.key]
    if (!step) return
    event.preventDefault()
    tiles[Math.max(0, Math.min(tiles.length - 1, at + step))].focus()
  }

  return (
    <div className="grid gap-3">
      <Input
        type="search"
        aria-label="Search icons"
        placeholder="Search icons…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          // Another word is another list: it starts at its first page.
          setPage(1)
        }}
      />
      {logos.isPending ? (
        <Skeleton className="h-4 w-40" />
      ) : (
        <p className="text-xs text-muted-foreground">
          {logos.isError
            ? "The logos could not be loaded."
            : total === 0
              ? `No logo matches “${q}”. Try another word, or upload your own.`
              : `${total} technology logo${total === 1 ? "" : "s"}${q ? ` for “${q}”` : ""}`}
        </p>
      )}
      <div
        role="group"
        aria-label="Logos"
        onKeyDown={onKeyDown}
        className="grid max-h-[22rem] grid-cols-3 gap-2 overflow-y-auto p-0.5 sm:grid-cols-4"
      >
        {items.map((logo) => {
          const selected = logo.icon === picked
          return (
            <Tooltip key={logo.icon}>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant={selected ? "secondary" : "outline"}
                    aria-pressed={selected}
                    onClick={() => onPick(logo.icon, logo.name)}
                    className="relative h-auto flex-col gap-2 px-2 py-3 text-xs font-normal"
                  />
                }
              >
                <TechnologyIcon
                  technology={logo}
                  className="size-10 rounded-lg border-0"
                />
                <span className="w-full truncate text-center">{logo.name}</span>
                {selected ? (
                  <CheckIcon
                    aria-hidden
                    className="absolute top-1.5 right-1.5 size-3.5 text-link"
                  />
                ) : null}
              </TooltipTrigger>
              <TooltipContent>{logo.name}</TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      {pages > 1 ? (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious {...turn(page - 1)} />
            </PaginationItem>
            <PaginationItem className="px-2 text-sm text-muted-foreground">
              Page {page} of {pages}
            </PaginationItem>
            <PaginationItem>
              <PaginationNext {...turn(page + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  )
}

/** A file of one's own: chosen or dropped, shown as it will look, sent only on "Use icon". */
function Upload({
  name,
  file,
  problem,
  sending,
  onChoose,
}: {
  name: string
  file: File | undefined
  problem: string
  sending: boolean
  onChoose: (file: File | undefined) => void
}) {
  // Any file gets through to `onChoose`, which says what is wrong with one that cannot be used.
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    onDrop: (accepted) => onChoose(accepted[0]),
  })
  // The chosen file as a picture, from the browser's own memory: nothing is sent to show it.
  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : undefined),
    [file]
  )
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview]
  )

  return (
    <div className="grid gap-3">
      <div
        {...getRootProps({
          className: cn(
            "flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50",
            isDragActive && "border-primary bg-primary/5"
          ),
        })}
      >
        <UploadIcon aria-hidden className="size-6 text-link" />
        <span className="text-sm font-semibold">
          Choose a file or drop it here
        </span>
        <span className="text-xs text-muted-foreground">
          PNG, JPEG, WebP or SVG · up to 2 MiB
        </span>
        <input
          {...getInputProps({
            "aria-label": "Icon file",
            // The file dialog offers these; a dropped file of another kind is told why not.
            accept: UPLOAD_TYPES.join(","),
          })}
        />
      </div>
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white">
            {preview && !whyNotUploadable(file) ? (
              // Drawn as a background, not as an element's address: the address is one this page
              // made for the file (blob:), and a background can only ever paint.
              <span
                role="img"
                aria-label={`Preview of ${file.name}`}
                style={{ backgroundImage: `url("${preview}")` }}
                className="size-full bg-contain bg-center bg-no-repeat bg-origin-content p-1"
              />
            ) : (
              <span className="text-lg font-semibold text-muted-foreground">
                {name.trim().charAt(0).toUpperCase() || "?"}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {fileSize(file.size)} ·{" "}
              {sending
                ? "Uploading…"
                : problem
                  ? "Not usable"
                  : "Ready to use, not uploaded yet"}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={sending}
            onClick={() => onChoose(undefined)}
          >
            Remove
          </Button>
        </div>
      ) : null}
      {problem ? (
        <Alert variant="destructive">
          <AlertDescription>
            {problem} The technology keeps the icon it has.
          </AlertDescription>
        </Alert>
      ) : (
        <p className="text-xs text-muted-foreground">
          The picture is uploaded when you choose “Use icon” and becomes the
          technology's icon when you save. It is stored as a PNG of at most 512
          pixels.
        </p>
      )}
    </div>
  )
}
