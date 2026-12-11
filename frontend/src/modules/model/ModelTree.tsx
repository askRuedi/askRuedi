import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  EllipsisIcon,
  FolderIcon,
  PlusIcon,
  LayersIcon,
  Trash2Icon,
  XIcon,
  type LucideIcon,
} from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { elementIcon, kindInfo } from "./kinds"
import { PaletteTile } from "./PaletteTile"
import {
  pathToRow,
  type AddOption,
  type TreeNode,
  type TreeSection,
} from "./tree"
import { scopeHref } from "./useModel"

const actionButton = buttonVariants({ variant: "ghost", size: "icon-xs" })

/**
 * The left pane's tree: the model in sections. An element's row is a link that makes it the
 * scope of the middle pane; rows with something inside fold. On hover or focus a row offers
 * to add inside it, to copy a reference for an agent, to delete it, and a menu with all of
 * that, which a right click opens too. The arrow keys move between rows and fold them.
 */
export function ModelTree({
  sections,
  selectedKey,
  scopeKey = null,
  filtering,
  defaultCollapsed = [],
  tabs = [],
  onDelete,
  onCopy,
}: {
  sections: TreeSection[]
  /** `<type>:<id>` of what the details pane shows, for example `element:<id>`. */
  selectedKey: string | null
  /** `element:<id>` of the scope of the middle pane. It is marked apart from the selection. */
  scopeKey?: string | null
  /** The tabs other modules add to an element's scope; a row's menu opens each: "Open in Views". */
  tabs?: { id: string; title: string }[]
  /** A filter is in use: every remaining row is shown, whatever was folded. */
  filtering: boolean
  defaultCollapsed?: string[]
  onDelete: (node: TreeNode) => void
  /** Settles when the reference is on the clipboard; fails when it could not be put there. */
  onCopy: (node: TreeNode) => Promise<unknown>
}) {
  const [collapsed, setCollapsed] = useState(() => new Set(defaultCollapsed))
  // The row whose copy just finished, and how: a check mark, or a cross when it failed.
  const [copied, setCopied] = useState<{ key: string; ok: boolean } | null>(
    null
  )

  // The row with the menu open; a right click opens it as the button does.
  const [menu, setMenu] = useState<string | null>(null)
  const nav = useRef<HTMLElement>(null)
  const navigate = useNavigate()

  // What the address points at is shown: the rows above it unfold when it changes, and it
  // is scrolled to. Folding them again afterwards stays possible.
  const target = selectedKey ?? scopeKey
  const [revealed, setRevealed] = useState<string | null>(null)
  if (target !== revealed) {
    setRevealed(target)
    const path = target ? pathToRow(sections, target) : null
    if (path?.some((key) => collapsed.has(key))) {
      setCollapsed(new Set([...collapsed].filter((key) => !path.includes(key))))
    }
  }
  useEffect(() => {
    nav.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView?.({ block: "nearest" })
  }, [target])

  // Up and Down move between the rows, Right and Left unfold and fold, Home and End jump.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const row = (event.target as HTMLElement).closest("a[data-row]")
    if (!row || !nav.current) return
    const rows = [...nav.current.querySelectorAll<HTMLElement>("a[data-row]")]
    const at = rows.indexOf(row as HTMLElement)
    const fold = row.parentElement?.querySelector<HTMLElement>(
      ":scope > button[aria-expanded]"
    )
    const go = {
      ArrowDown: () => rows[at + 1]?.focus(),
      ArrowUp: () => rows[at - 1]?.focus(),
      Home: () => rows[0]?.focus(),
      End: () => rows[rows.length - 1]?.focus(),
      ArrowRight: () =>
        fold?.getAttribute("aria-expanded") === "false" && fold.click(),
      ArrowLeft: () =>
        fold?.getAttribute("aria-expanded") === "true" && fold.click(),
    }[event.key]
    if (!go) return
    event.preventDefault()
    go()
  }

  const toggle = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })

  const copy = (node: TreeNode) => {
    const show = (ok: boolean) => {
      setCopied({ key: node.key, ok })
      setTimeout(
        () => setCopied((now) => (now?.key === node.key ? null : now)),
        1500
      )
    }
    onCopy(node).then(
      () => show(true),
      () => show(false)
    )
  }

  const row = (node: TreeNode, depth: number) => {
    const open = filtering || !collapsed.has(node.key)
    const own = `${node.type}:${node.id}`
    const selected = own === selectedKey
    const scoped = own === scopeKey
    const Icon = iconOf(node)
    const info = node.type === "element" ? kindInfo(node.kind) : undefined
    return (
      <li key={node.key}>
        <div
          className={cn(
            // While the row's menu is open the pointer is on the menu, not the row: the row
            // stays marked, and its actions stay, because the menu is anchored to them.
            "group/row flex h-7 items-center rounded-md pr-1 text-sm hover:bg-muted has-data-popup-open:bg-muted",
            scoped && "bg-muted font-medium",
            // What is inspected inside the scope is marked in the accent colour and by weight.
            selected &&
              !scoped &&
              "bg-primary/10 font-medium hover:bg-primary/15"
          )}
          style={{ paddingLeft: 4 + depth * 14 }}
          onContextMenu={(event) => {
            event.preventDefault()
            setMenu(node.key)
          }}
        >
          {node.children.length > 0 ? (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${open ? "Fold" : "Unfold"} ${node.label}`}
              disabled={filtering}
              onClick={() => toggle(node.key)}
              className="flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
            >
              {open ? (
                <ChevronDownIcon className="size-3.5" />
              ) : (
                <ChevronRightIcon className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="size-5 shrink-0" />
          )}
          <Link
            to={node.to}
            data-row
            aria-current={scoped ? "page" : selected ? "true" : undefined}
            className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <PaletteTile
              row={node.paletteRow}
              icon={Icon}
              // A coloured group's folder sits on a tile in the group's colour.
              className={cn(
                node.tint,
                node.type === "group" &&
                  node.tint &&
                  "border-(--c4-system-border) bg-(--c4-system) text-(color:--c4-text)"
              )}
            />
            <span className="min-w-0 truncate">{node.label}</span>
            {node.hint ? (
              <span className="min-w-0 shrink-[2] truncate text-xs font-normal text-muted-foreground">
                {node.hint}
              </span>
            ) : null}
          </Link>
          <div className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex group-has-data-popup-open/row:flex">
            <Add adds={node.adds} where={node.label} />
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={`Copy a reference to ${node.label}`}
                    onClick={() => copy(node)}
                    className={actionButton}
                  />
                }
              >
                {copied?.key !== node.key ? (
                  <CopyIcon />
                ) : copied.ok ? (
                  <CheckIcon />
                ) : (
                  <XIcon />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {copied?.key === node.key && !copied.ok
                  ? "Could not copy: the browser refused the clipboard"
                  : "Copy a reference for an agent"}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={`Delete ${node.label}`}
                    onClick={() => onDelete(node)}
                    className={actionButton}
                  />
                }
              >
                <Trash2Icon />
              </TooltipTrigger>
              <TooltipContent>Delete</TooltipContent>
            </Tooltip>
            <DropdownMenu
              open={menu === node.key}
              onOpenChange={(open) => setMenu(open ? node.key : null)}
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <DropdownMenuTrigger
                      aria-label={`More actions for ${node.label}`}
                      className={actionButton}
                    />
                  }
                >
                  <EllipsisIcon />
                </TooltipTrigger>
                <TooltipContent>More actions</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuItem onClick={() => navigate(node.to)}>
                  Open
                </DropdownMenuItem>
                {node.adds.map((add) => (
                  <DropdownMenuItem
                    key={add.to}
                    onClick={() => navigate(add.to)}
                  >
                    Add {add.label.toLowerCase()}
                  </DropdownMenuItem>
                ))}
                {info && info.parentKinds.length > 0 ? (
                  // Moving is choosing another parent: the details open on it, where it sits.
                  <DropdownMenuItem
                    onClick={() =>
                      navigate(`?element=${node.id}`, {
                        state: { focus: "Parent" },
                      })
                    }
                  >
                    Move…
                  </DropdownMenuItem>
                ) : null}
                {info && !info.deployment
                  ? tabs.map((tab) => (
                      <DropdownMenuItem
                        key={tab.id}
                        onClick={() => navigate(scopeHref(node.id, tab.id))}
                      >
                        Open in {tab.title}
                      </DropdownMenuItem>
                    ))
                  : null}
                <DropdownMenuItem onClick={() => copy(node)}>
                  Copy a reference
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(node)}
                >
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {open && node.children.length > 0 ? (
          <ul>{node.children.map((child) => row(child, depth + 1))}</ul>
        ) : null}
      </li>
    )
  }

  return (
    <nav
      ref={nav}
      aria-label="Elements"
      onKeyDown={onKeyDown}
      className="min-h-0 flex-1 overflow-y-auto p-2"
    >
      {sections.map((section) => (
        <section key={section.id} className="mb-4">
          <div className="flex h-6 items-center justify-between pr-1 pl-2">
            <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {section.title}
            </h2>
            <Add adds={section.adds} section={section.title} />
          </div>
          <ul className="mt-1">{section.nodes.map((node) => row(node, 0))}</ul>
          {section.nodes.length === 0 ? (
            <p className="px-2 py-1 text-sm text-muted-foreground">
              {filtering ? "No match" : "None yet"}
            </p>
          ) : null}
        </section>
      ))}
    </nav>
  )
}

function iconOf(node: TreeNode): LucideIcon {
  if (node.type === "group") return FolderIcon
  if (node.type === "environment") return LayersIcon
  return elementIcon(node.kind, node.containerType) ?? FolderIcon
}

/**
 * One thing to add is a button; several are a menu. `where` names the row it adds to,
 * `section` the section when it is the section's own +.
 */
function Add({
  adds,
  where,
  section,
}: {
  adds: AddOption[]
  where?: string
  section?: string
}) {
  const navigate = useNavigate()
  if (adds.length === 0) return null
  if (adds.length === 1) {
    const what = adds[0].label.toLowerCase()
    const label = where ? `Add ${what} to ${where}` : `Add ${what}`
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link to={adds[0].to} aria-label={label} className={actionButton} />
          }
        >
          <PlusIcon />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={`Add to ${where ?? section}`}
              className={actionButton}
            />
          }
        >
          <PlusIcon />
        </TooltipTrigger>
        <TooltipContent>Add</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-56">
        {adds.map((add) => (
          <DropdownMenuItem key={add.to} onClick={() => navigate(add.to)}>
            {add.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
