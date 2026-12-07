import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowUpRightIcon, PlusIcon } from "lucide-react"

import { ConfirmDelete } from "@/app/ConfirmDelete"
import { discardUnsaved } from "@/app/unsaved"
import { buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { DeletionNotes } from "@/shell/DeletionNotes"
import { DetailSections } from "@/shell/DetailSections"
import { sectionsFor, type PaneProps } from "@/shell/module"
import { useModules } from "@/shell/ModulesContext"
import type { Element, Model } from "@/api/types"
import {
  closesSelection,
  goingWith,
  goneWith,
  whatGoesWith,
  whatGoesWithEnvironment,
} from "./deletion"
import { ElementForm } from "./ElementForm"
import { EnvironmentForm } from "./EnvironmentForm"
import { GroupForm } from "./GroupForm"
import { ELEMENT_SUBJECT, kindInfo } from "./kinds"
import { Landing } from "./Landing"
import { modelHref, SelectionLinks, type SelectionTarget } from "./links"
import { ModelTree } from "./ModelTree"
import { RelationshipForm } from "./RelationshipForm"
import { Relationships } from "./Relationships"
import {
  useElementMutations,
  useEnvironmentMutations,
  useGroupMutations,
} from "./queries"
import { copyText, referenceOf } from "./reference"
import { childrenOf } from "./scope"
import { ScopeWorkspace } from "./ScopeWorkspace"
import { addsOf, buildTree, type AddOption, type TreeNode } from "./tree"
import { scopeHref, useModel, type Selection } from "./useModel"

/** The left pane: the model as a tree, with a filter and what can be added where one stands. */
export function ModelList({ workspace }: PaneProps) {
  const { model, loading, selection, selectedKey, scope, clear, open } =
    useModel(workspace)
  const [filter, setFilter] = useState("")
  const [deleting, setDeleting] = useState<TreeNode | null>(null)
  const elements = useElementMutations(workspace)
  const groups = useGroupMutations(workspace)
  const environments = useEnvironmentMutations(workspace)
  const navigate = useNavigate()
  const tabs = sectionsFor(useModules(), ELEMENT_SUBJECT, "tab").map(
    ({ module, section }) => ({ id: module.id, title: section.title })
  )

  // What a row of the tree stands for, with what deleting it means.
  const subjectOf = (node: TreeNode | null) => {
    if (!model || !node) return null
    if (node.type === "group") {
      const group = model.groups.find((g) => g.id === node.id)
      return group
        ? {
            what: "group",
            name: group.name,
            consequence: "Its members stay in the model, ungrouped.",
            remove: groups.remove,
            run: (done: () => void) =>
              groups.remove.mutate(group, { onSuccess: done }),
          }
        : null
    }
    if (node.type === "environment") {
      const environment = model.deploymentEnvironments.find(
        (e) => e.id === node.id
      )
      return environment
        ? {
            what: "deployment environment",
            name: environment.name,
            consequence: `${whatGoesWithEnvironment(model, environment.id) ?? ""} The software systems and containers stay.`,
            remove: environments.remove,
            run: (done: () => void) =>
              environments.remove.mutate(environment, { onSuccess: done }),
          }
        : null
    }
    const element = model.elements.find((e) => e.id === node.id)
    return element
      ? {
          what: kindInfo(element.kind)?.singular.toLowerCase() ?? "element",
          name: element.name,
          consequence: `It is removed from this workspace's model. ${whatGoesWith(model, element.id) ?? ""}`,
          // What other modules lose with it, as more sentences.
          notes: (
            <DeletionNotes
              workspace={workspace}
              subject={ELEMENT_SUBJECT}
              subjectIds={[...goingWith(model, element.id)]}
            />
          ),
          remove: elements.remove,
          run: (done: () => void) =>
            elements.remove.mutate(element, { onSuccess: done }),
        }
      : null
  }
  const subject = subjectOf(deleting)

  const copy = (node: TreeNode) =>
    copyText(navigator.clipboard, referenceOf(node, workspace))

  const sections = model ? buildTree(model, filter) : []
  const filtering = filter.trim() !== ""
  // What can be added where one stands: inside the scope, or, where the scope can hold
  // nothing, at the top of the model.
  const inScope = scope.type === "element" ? addsOf(scope.element) : []
  const adds: AddOption[] =
    inScope.length > 0 ? inScope : sections.flatMap((section) => section.adds)

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b p-2">
        <Input
          type="search"
          aria-label="Filter elements"
          placeholder="Filter elements…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {adds.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={
                scope.type === "element" && inScope.length > 0
                  ? `Add inside ${scope.element.name}`
                  : "Add to the model"
              }
              title="Add"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <PlusIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {adds.map((add) => (
                <DropdownMenuItem key={add.to} onClick={() => navigate(add.to)}>
                  {add.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {model ? (
        filtering && sections.every((section) => section.nodes.length === 0) ? (
          <p className="p-4 text-sm text-muted-foreground">
            Nothing in the model matches “{filter.trim()}”.{" "}
            <button
              type="button"
              className="underline underline-offset-3"
              onClick={() => setFilter("")}
            >
              Clear the filter
            </button>
          </p>
        ) : (
          <ModelTree
            sections={sections}
            selectedKey={selectedKey}
            scopeKey={
              scope.type === "element" ? `element:${scope.element.id}` : null
            }
            filtering={filtering}
            tabs={tabs}
            onCopy={copy}
            onDelete={(node) => {
              elements.remove.reset()
              groups.remove.reset()
              environments.remove.reset()
              setDeleting(node)
            }}
          />
        )
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          {loading ? "Loading…" : "The model could not be loaded."}
        </p>
      )}
      {subject ? (
        <ConfirmDelete
          open
          title={`Delete ${subject.what} "${subject.name}"?`}
          pending={subject.remove.isPending}
          error={subject.remove.error?.message}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            // Decided on the model before the delete: what was open may go with it.
            const gone = model ? goneWith(model, deleting!) : new Set<string>()
            const closes = model
              ? closesSelection(model, deleting!, selection)
              : false
            const scopeGoes =
              scope.type === "element" && gone.has(scope.element.id)
            const above =
              model?.elements.find((e) => e.id === deleting!.id)?.parent ?? null
            subject.run(() => {
              setDeleting(null)
              if (!scopeGoes && !closes) return
              // What was being typed was about something that no longer exists.
              discardUnsaved()
              if (scopeGoes) open(above)
              else clear()
            })
          }}
        >
          {subject.consequence} {"notes" in subject ? subject.notes : null} This
          cannot be undone.
        </ConfirmDelete>
      ) : null}
    </div>
  )
}

/** The middle pane: the scope with its tabs, or the whole model to pick a scope from. */
export function ModelMain({ workspace }: PaneProps) {
  const { model, loading, selection, scope, tab } = useModel(workspace)
  if (model && scope.type === "element") {
    return (
      <ScopeWorkspace
        // Another scope starts with its own search and filters.
        key={scope.element.id}
        workspace={workspace}
        model={model}
        scope={scope.element}
        tab={tab}
        selection={selection}
      />
    )
  }
  if (model && scope.type === "missing") {
    return (
      <div className="grid justify-items-start gap-3 p-6 text-sm text-muted-foreground">
        <p>This element is not in the workspace. It may have been deleted.</p>
        <Link
          to={scopeHref(null)}
          className={buttonVariants({ variant: "outline" })}
        >
          Show the whole model
        </Link>
      </div>
    )
  }
  return <Landing model={model} loading={loading} selectedId={null} />
}

/** The right pane: the form of what is inspected, which is the scope until something else is picked. */
export function ModelDetails({ workspace }: PaneProps) {
  const { model, loading, inspected, scope, here, select, clear, open } =
    useModel(workspace)
  const pane = useRef<HTMLDivElement>(null)
  const location = useLocation()

  // A link that says which field it is after ("Edit in details", "Move…") puts the cursor there.
  const focus = (location.state as { focus?: string } | null)?.focus
  useEffect(() => {
    if (!focus) return
    const label = [...(pane.current?.querySelectorAll("label") ?? [])].find(
      (l) => l.textContent === focus
    )
    if (label) document.getElementById(label.htmlFor)?.focus()
  }, [focus, location.key])

  // Links in the forms select within the scope and tab that are open.
  const href = (target: SelectionTarget) =>
    "relationship" in target
      ? here({ relationship: target.relationship })
      : "newRelationshipFrom" in target
        ? here({ new: "relationship", source: target.newRelationshipFrom })
        : modelHref(target)

  // Decided on the model before the delete: the scope may be what goes, or sit inside it.
  const afterDeleted = (model: Model, element: Element) => () => {
    if (
      scope.type === "element" &&
      goingWith(model, element.id).has(scope.element.id)
    ) {
      open(element.parent)
    } else clear()
  }

  return (
    <div ref={pane} className="h-full">
      <SelectionLinks.Provider value={href}>{form()}</SelectionLinks.Provider>
    </div>
  )

  function form() {
    if (model && inspected.type === "new") {
      if (inspected.what === "relationship") {
        return (
          <RelationshipForm
            key={`new:relationship:${inspected.source ?? ""}`}
            workspace={workspace}
            model={model}
            source={inspected.source}
            onCreated={(created) => select("relationship", created.id)}
            onDeleted={clear}
            onCancel={clear}
          />
        )
      }
      if (inspected.what === "environment") {
        return (
          <EnvironmentForm
            key="new:environment"
            workspace={workspace}
            model={model}
            onCreated={(created) => select("environment", created.id)}
            onDeleted={clear}
            onCancel={clear}
          />
        )
      }
      if (inspected.what === "group") {
        return (
          <GroupForm
            key={`new:group:${inspected.parent ?? ""}`}
            workspace={workspace}
            model={model}
            parent={inspected.parent}
            onCreated={(created) => select("group", created.id)}
            onDeleted={clear}
            onCancel={clear}
          />
        )
      }
      return (
        <ElementForm
          key={`new:${inspected.what}:${inspected.parent ?? ""}:${inspected.external ?? ""}:${inspected.group ?? ""}:${inspected.environment ?? ""}`}
          workspace={workspace}
          model={model}
          info={kindInfo(inspected.what)!}
          defaults={{
            parent: inspected.parent,
            external: inspected.external,
            group: inspected.group,
            environment: inspected.environment,
          }}
          onCreated={(created) => select("element", created.id)}
          onDeleted={clear}
          onCancel={clear}
        />
      )
    }
    if (model && inspected.type === "element") {
      const { element } = inspected
      return (
        <ElementForm
          key={element.id}
          workspace={workspace}
          model={model}
          info={kindInfo(element.kind)!}
          element={element}
          onCreated={(created) => select("element", created.id)}
          onDeleted={afterDeleted(model, element)}
          onCancel={clear}
        >
          <Relationships model={model} element={element} />
          <Inside model={model} element={element} />
          <DetailSections
            workspace={workspace}
            subject={ELEMENT_SUBJECT}
            subjectId={element.id}
          />
        </ElementForm>
      )
    }
    if (model && inspected.type === "relationship") {
      const { relationship } = inspected
      return (
        <RelationshipForm
          key={relationship.id}
          workspace={workspace}
          model={model}
          relationship={relationship}
          onCreated={(created) => select("relationship", created.id)}
          onDeleted={clear}
          onCancel={clear}
        >
          <Endpoints
            model={model}
            ids={[relationship.source, relationship.target]}
          />
        </RelationshipForm>
      )
    }
    if (model && inspected.type === "group") {
      const { group } = inspected
      return (
        <GroupForm
          key={group.id}
          workspace={workspace}
          model={model}
          group={group}
          onCreated={(created) => select("group", created.id)}
          onDeleted={clear}
          onCancel={clear}
        />
      )
    }
    if (model && inspected.type === "environment") {
      const { environment } = inspected
      return (
        <EnvironmentForm
          key={environment.id}
          workspace={workspace}
          model={model}
          environment={environment}
          onCreated={(created) => select("environment", created.id)}
          onDeleted={clear}
          onCancel={clear}
        />
      )
    }
    return (
      <p className="p-4 text-sm text-muted-foreground">
        {detailsPlaceholder(model, loading, inspected)}
      </p>
    )
  }
}

const sectionHeading =
  "text-xs font-semibold tracking-wider text-muted-foreground uppercase"

/** What sits directly inside the inspected element, each a link that opens it. */
function Inside({ model, element }: { model: Model; element: Element }) {
  const children = childrenOf(model, element.id)
  if (children.length === 0) return null
  return (
    <section className="grid gap-2 border-t pt-4">
      <h3 className={sectionHeading}>Inside ({children.length})</h3>
      <ul className="grid gap-1 text-sm">
        {children.map((child) => (
          <li key={child.id}>
            <Link
              to={scopeHref(child.id)}
              className="rounded-sm hover:underline focus-visible:underline focus-visible:outline-none"
            >
              {child.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The two ends of the inspected relationship, each a link that opens that element. */
function Endpoints({ model, ids }: { model: Model; ids: string[] }) {
  return (
    <section className="grid gap-2 border-t pt-4">
      <h3 className={sectionHeading}>Endpoints</h3>
      <ul className="grid gap-1 text-sm">
        {ids.map((id) => {
          const element = model.elements.find((e) => e.id === id)
          return element ? (
            <li key={id}>
              <Link
                to={scopeHref(id)}
                className="inline-flex items-center gap-1 rounded-sm text-primary hover:underline focus-visible:underline focus-visible:outline-none"
              >
                Open {element.name}
                <ArrowUpRightIcon className="size-3.5" />
              </Link>
            </li>
          ) : null
        })}
      </ul>
    </section>
  )
}

/** What the details pane says when it has no form to show. */
export function detailsPlaceholder(
  model: Model | undefined,
  loading: boolean,
  selection: Selection
): string {
  if (loading) return "Loading…"
  if (!model) return "The model could not be loaded."
  if (selection.type === "missing") {
    return `This ${selection.what} is not in the workspace. It may have been deleted.`
  }
  return "Select an element to see and edit it, or add one with the + buttons on the left."
}
