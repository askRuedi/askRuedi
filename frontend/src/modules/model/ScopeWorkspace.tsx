import { Fragment, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { PlusIcon } from "lucide-react"

import type { Element, Model } from "@/api/types"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { Contributed } from "@/shell/DetailSections"
import { sectionsFor } from "@/shell/module"
import { useModules } from "@/shell/ModulesContext"
import { paletteRowOf, tintOf } from "./c4Colour"
import { ElementTable } from "./ElementTable"
import { ELEMENT_SUBJECT, elementIcon, kindInfo } from "./kinds"
import { OverviewTab } from "./OverviewTab"
import { PaletteTile } from "./PaletteTile"
import { RelationshipTable } from "./RelationshipTable"
import {
  childKindsOf,
  childrenOf,
  pathTo,
  relationshipsOf,
  typeLabelOf,
} from "./scope"
import { scopeHref, type Selection } from "./useModel"

/** The tabs Model itself gives a scope, the overview first; other modules add theirs after these. */
const ELEMENTS = "elements"
const RELATIONSHIPS = "relationships"
const OVERVIEW = "overview"

/** The section of the tree a top-level element stands in, as the tree names it. */
function sectionOf(model: Model, top: Element): string {
  if (top.kind === "person") return "People"
  if (top.kind === "software_system") {
    return top.external ? "External systems" : "Internal systems"
  }
  return (
    model.deploymentEnvironments.find((e) => e.id === top.environment)?.name ??
    "Deployment environments"
  )
}

/** What an element is, in a few words: "Container · Service", "Software system · Internal". */
export function subtitleOf(element: Element): string {
  const kind = kindInfo(element.kind)?.singular ?? element.kind
  const type = typeLabelOf(element)
  return [
    kind,
    type === kind ? null : type,
    element.external == null
      ? null
      : element.external
        ? "External"
        : "Internal",
  ]
    .filter(Boolean)
    .join(" · ")
}

/**
 * The middle pane for one element: who it is, and tabs for a summary, what is inside it, its
 * relationships and what other modules know about it. Nothing is edited here;
 * what is picked in a tab is edited in the details pane, and the scope stays.
 */
export function ScopeWorkspace({
  workspace,
  model,
  scope,
  tab: wanted,
  selection,
}: {
  workspace: string
  model: Model
  scope: Element
  /** The tab the address asks for. */
  tab: string | null
  selection: Selection
}) {
  const [withDescendants, setWithDescendants] = useState(false)
  const modules = useModules()
  const info = kindInfo(scope.kind)
  const childKinds = childKindsOf(scope.kind)
  const children = childrenOf(model, scope.id)
  const direct = relationshipsOf(model, scope.id, false)
  const relationships = withDescendants
    ? relationshipsOf(model, scope.id, true)
    : direct
  // Views show the static model; what runs where has no tab from them.
  const contributed = info?.deployment
    ? []
    : sectionsFor(modules, ELEMENT_SUBJECT, "tab")

  const tabs = [
    { id: OVERVIEW, title: "Overview" },
    ...(childKinds.length > 0
      ? [{ id: ELEMENTS, title: `Elements (${children.length})` }]
      : []),
    { id: RELATIONSHIPS, title: `Relationships (${direct.length})` },
    ...contributed.map(({ module, section }) => ({
      id: module.id,
      title: section.title,
    })),
  ]
  // Without a tab in the address the overview is shown, unless the address selects
  // something: then the tab that lists it is, so that it is seen where it stands.
  const selects =
    selection.type === "relationship" ||
    (selection.type === "new" && selection.what === "relationship")
      ? RELATIONSHIPS
      : selection.type === "element" || selection.type === "new"
        ? ELEMENTS
        : OVERVIEW
  const active =
    tabs.find((t) => t.id === wanted)?.id ??
    tabs.find((t) => t.id === selects)?.id ??
    OVERVIEW

  const path = pathTo(model, scope.id)
  const what = (
    childKinds.length === 1 ? childKinds[0].plural : "Elements"
  ).toLowerCase()
  const adds = childKinds.map((kind) => ({
    label: kind.singular.toLowerCase(),
    to: scopeHref(scope.id, ELEMENTS, { new: kind.kind, parent: scope.id }),
  }))
  const Section = contributed.find(({ module }) => module.id === active)
    ?.section.Section

  return (
    <Tabs value={active} className="h-full gap-0">
      <header className="shrink-0 border-b px-6 pt-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to={scopeHref(null)} />}>
                {sectionOf(model, path[0] ?? scope)}
              </BreadcrumbLink>
            </BreadcrumbItem>
            {path.map((ancestor) => (
              <Fragment key={ancestor.id}>
                <BreadcrumbSeparator>/</BreadcrumbSeparator>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link to={scopeHref(ancestor.id)} />}>
                    {ancestor.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </Fragment>
            ))}
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbPage>{scope.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="mt-3 flex flex-wrap items-start gap-3">
          <PaletteTile
            row={paletteRowOf(model, scope)}
            icon={elementIcon(scope.kind, scope.containerType)}
            className={cn(
              "size-10 rounded-md [&>svg]:size-5",
              tintOf(model, scope)
            )}
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              {scope.name}
            </h1>
            <p className="text-sm text-muted-foreground">{subtitleOf(scope)}</p>
          </div>
          {info?.deployment ? null : (
            <div className="flex gap-2">
              <Contributed
                workspace={workspace}
                subject={ELEMENT_SUBJECT}
                subjectId={scope.id}
                place="actions"
              />
            </div>
          )}
        </div>
        {scope.description ? (
          <p className="mt-3 max-w-prose text-sm">{scope.description}</p>
        ) : null}
        <TabsList
          variant="line"
          aria-label="About this element"
          className="mt-4"
        >
          {tabs.map((t) => (
            <TabsTrigger
              key={t.id}
              value={t.id}
              nativeButton={false}
              // A tab is about the scope: what was inspected in another tab is let go.
              render={<Link to={scopeHref(scope.id, t.id)} />}
            >
              {t.title}
            </TabsTrigger>
          ))}
        </TabsList>
      </header>
      {/* Model's own tabs stay mounted, so their search, filters and scrolling outlast a look at another tab. */}
      {childKinds.length > 0 ? (
        <TabsContent value={ELEMENTS} keepMounted className={PANEL}>
          <ElementTable
            model={model}
            elements={children}
            what={what}
            selectedId={
              selection.type === "element" ? selection.element.id : null
            }
            inspectHref={(e) =>
              scopeHref(scope.id, ELEMENTS, { element: e.id })
            }
            openHref={(e) => scopeHref(e.id)}
            action={<Add adds={adds} />}
            empty={
              <div className="grid justify-items-start gap-3 py-6 text-sm text-muted-foreground">
                <p>
                  {scope.name} has no {what} yet.
                </p>
                <Add adds={adds} />
              </div>
            }
          />
        </TabsContent>
      ) : null}
      <TabsContent value={RELATIONSHIPS} keepMounted className={PANEL}>
        <RelationshipTable
          model={model}
          rows={relationships}
          selectedId={
            selection.type === "relationship" ? selection.relationship.id : null
          }
          inspectHref={(r) =>
            scopeHref(scope.id, RELATIONSHIPS, { relationship: r.id })
          }
          action={
            <Link
              to={scopeHref(scope.id, RELATIONSHIPS, {
                new: "relationship",
                source: scope.id,
              })}
              className={buttonVariants()}
            >
              <PlusIcon />
              Add relationship
            </Link>
          }
          none={
            withDescendants
              ? `Neither ${scope.name} nor anything inside it has a relationship yet.`
              : `${scope.name} has no relationships of its own yet.`
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">
              Scope: {scope.name}
              {withDescendants ? " and everything inside it" : " itself"}
            </p>
            {childKinds.length > 0 ? (
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={withDescendants}
                  onCheckedChange={(checked) =>
                    setWithDescendants(checked === true)
                  }
                />
                Include descendants
              </label>
            ) : null}
          </div>
        </RelationshipTable>
      </TabsContent>
      {Section ? (
        <TabsContent value={active} className={PANEL}>
          <Section workspace={workspace} subjectId={scope.id} />
        </TabsContent>
      ) : null}
      <TabsContent value={OVERVIEW} className={PANEL}>
        <OverviewTab workspace={workspace} model={model} element={scope} />
      </TabsContent>
    </Tabs>
  )
}

/** A tab's panel fills what the header leaves and scrolls on its own. */
const PANEL = "min-h-0 flex-1 overflow-y-auto px-6 pb-6"

/** One thing to add is a button; several are a menu, named `label` where the host says so. */
export function Add({
  adds,
  label = "Add…",
}: {
  adds: { label: string; to: string }[]
  label?: string
}) {
  const navigate = useNavigate()
  if (adds.length === 0) return null
  if (adds.length === 1) {
    return (
      <Link to={adds[0].to} className={buttonVariants()}>
        <PlusIcon />
        Add {adds[0].label}
      </Link>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants()}>
        <PlusIcon />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {adds.map((add) => (
          <DropdownMenuItem key={add.to} onClick={() => navigate(add.to)}>
            Add {add.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
