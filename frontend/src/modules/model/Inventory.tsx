import { Link } from "react-router-dom"
import {
  ArrowLeftRightIcon,
  HeartPulseIcon,
  LayoutListIcon,
  PlusIcon,
  type LucideIcon,
} from "lucide-react"

import type { Model } from "@/api/types"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { buttonVariants } from "@/components/ui/button"
import { ElementTable } from "./ElementTable"
import { HealthPanel } from "./Health"
import { KINDS } from "./kinds"
import { RelationshipTable } from "./RelationshipTable"
import { allRelationships } from "./scope"
import { Add } from "./ScopeWorkspace"
import {
  inventoryHref,
  scopeHref,
  type Inventory,
  type Selection,
} from "./useModel"

/** The lists across the workspace, in the order the explorer offers them. */
export const INVENTORIES: {
  id: Inventory
  title: string
  about: string
  icon: LucideIcon
}[] = [
  {
    id: "elements",
    title: "All elements",
    icon: LayoutListIcon,
    about: "Every element in this workspace's model, of any kind.",
  },
  {
    id: "relationships",
    title: "All relationships",
    icon: ArrowLeftRightIcon,
    about: "Every relationship in this workspace's model, each once.",
  },
  {
    id: "health",
    title: "Model health",
    icon: HeartPulseIcon,
    about: "Validation and architecture quality across this workspace.",
  },
]

/** What "Add element" offers in any workspace: the kinds that need no environment, a software system as the tree names it. */
const KINDS_TO_ADD: { label: string; selected: Record<string, string> }[] = [
  { label: "person", selected: { new: "person" } },
  { label: "internal system", selected: { new: "software_system" } },
  {
    label: "external system",
    selected: { new: "software_system", external: "true" },
  },
  { label: "container", selected: { new: "container" } },
  { label: "component", selected: { new: "component" } },
]
const ADDS = KINDS_TO_ADD.map(({ label, selected }) => ({
  label,
  to: inventoryHref("elements", selected),
}))

/**
 * The middle pane for a page across the workspace: every element, every relationship, or
 * what the health check finds.
 * It is no scope, so it has no tabs. What is picked is edited in the details pane and the
 * list stays; opening a row leads to that element's own scope.
 */
export function InventoryWorkspace({
  workspace,
  model,
  inventory,
  selection,
  finding = null,
}: {
  workspace: string
  model: Model
  inventory: Inventory
  selection: Selection
  /** The id of the finding selected on the health page. */
  finding?: string | null
}) {
  const { title, about } = INVENTORIES.find((i) => i.id === inventory)!
  // Kept apart by workspace: a filter names elements of one.
  const stateKey = `ruedi:${workspace}:all-${inventory}`
  // A deployment element needs an environment to be in; its form asks which.
  const adds = [
    ...ADDS,
    ...(model.deploymentEnvironments.length > 0
      ? KINDS.filter((kind) => kind.deployment).map((kind) => ({
          label: kind.singular.toLowerCase(),
          to: inventoryHref("elements", { new: kind.kind }),
        }))
      : []),
  ]
  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 px-6 pt-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to={scopeHref(null)} />}>
                Model
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{about}</p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        {inventory === "health" ? (
          <HealthPanel
            workspace={workspace}
            model={model}
            selectedId={finding}
          />
        ) : inventory === "elements" ? (
          <ElementTable
            inventory
            stateKey={stateKey}
            model={model}
            elements={model.elements}
            what="elements"
            selectedId={
              selection.type === "element" ? selection.element.id : null
            }
            inspectHref={(e) => inventoryHref("elements", { element: e.id })}
            openHref={(e) => scopeHref(e.id)}
            action={<Add adds={adds} label="Add element" />}
            empty={
              <div className="grid justify-items-start gap-3 py-6 text-sm text-muted-foreground">
                <p>This workspace has no elements yet.</p>
                <Add adds={adds} label="Add element" />
              </div>
            }
          />
        ) : (
          <RelationshipTable
            ends
            stateKey={stateKey}
            model={model}
            rows={allRelationships(model)}
            selectedId={
              selection.type === "relationship"
                ? selection.relationship.id
                : null
            }
            inspectHref={(r) =>
              inventoryHref("relationships", { relationship: r.id })
            }
            action={
              <Link
                to={inventoryHref("relationships", { new: "relationship" })}
                className={buttonVariants()}
              >
                <PlusIcon />
                Add relationship
              </Link>
            }
            none="This workspace has no relationships yet."
          >
            {/* The model holds only relationships somebody stated; Views derive their lines per view. */}
            <p className="text-sm text-muted-foreground">
              Workspace-wide · explicit relationships
            </p>
          </RelationshipTable>
        )}
      </div>
    </div>
  )
}
