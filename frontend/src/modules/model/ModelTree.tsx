import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { elementIcon } from "./kinds"
import type { AddOption, TreeNode, TreeSection } from "./tree"
import { TONE } from "./tone"

const actionButton = buttonVariants({ variant: "ghost", size: "icon-xs" })

/**
 * The left pane's tree: the model in sections, each row a link that selects it. Rows with
 * something inside fold. On hover or focus a row offers to add inside it, to copy a
 * reference for an agent, and to delete it.
 */
export function ModelTree({
  sections,
  selectedKey,
  filtering,
  defaultCollapsed = [],
  onDelete,
  onCopy,
}: {
  sections: TreeSection[]
  /** `<type>:<id>` of what is selected, for example `element:<id>`. */
  selectedKey: string | null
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
    const selected = `${node.type}:${node.id}` === selectedKey
    const Icon = iconOf(node)
    return (
      <li key={node.key}>
        <div
          className={cn(
            // While the row's menu is open the pointer is on the menu, not the row: the row
            // stays marked, and its actions stay, because the menu is anchored to them.
            "group/row flex h-7 items-center rounded-md pr-1 text-sm hover:bg-muted has-data-popup-open:bg-muted",
            selected && "bg-muted font-medium"
          )}
          style={{ paddingLeft: 4 + depth * 14 }}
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
            to={`?${node.type}=${node.id}`}
            aria-current={selected ? "true" : undefined}
            className="flex h-full min-w-0 flex-1 items-center gap-2"
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                node.tone ? TONE[node.tone].text : "text-muted-foreground"
              )}
            />
            <span className="min-w-0 truncate">{node.label}</span>
            {node.hint ? (
              <span className="min-w-0 shrink-[2] truncate text-xs font-normal text-muted-foreground">
                {node.hint}
              </span>
            ) : null}
            {node.external ? (
              <span
                title="External"
                className="shrink-0 rounded-sm border px-1 text-[0.625rem] leading-4 font-medium tracking-wide text-muted-foreground uppercase"
              >
                ext
              </span>
            ) : null}
          </Link>
          <div className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex group-has-data-popup-open/row:flex">
            <Add adds={node.adds} where={node.label} />
            <button
              type="button"
              aria-label={`Copy a reference to ${node.label}`}
              title={
                copied?.key === node.key && !copied.ok
                  ? "Could not copy: the browser refused the clipboard"
                  : "Copy a reference for an agent"
              }
              onClick={() => copy(node)}
              className={actionButton}
            >
              {copied?.key !== node.key ? (
                <CopyIcon />
              ) : copied.ok ? (
                <CheckIcon />
              ) : (
                <XIcon />
              )}
            </button>
            <button
              type="button"
              aria-label={`Delete ${node.label}`}
              title="Delete"
              onClick={() => onDelete(node)}
              className={actionButton}
            >
              <Trash2Icon />
            </button>
          </div>
        </div>
        {open && node.children.length > 0 ? (
          <ul>{node.children.map((child) => row(child, depth + 1))}</ul>
        ) : null}
      </li>
    )
  }

  return (
    <nav aria-label="Elements" className="min-h-0 flex-1 overflow-y-auto p-2">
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
      <Link
        to={adds[0].to}
        aria-label={label}
        title={label}
        className={actionButton}
      >
        <PlusIcon />
      </Link>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Add to ${where ?? section}`}
        title="Add"
        className={actionButton}
      >
        <PlusIcon />
      </DropdownMenuTrigger>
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
