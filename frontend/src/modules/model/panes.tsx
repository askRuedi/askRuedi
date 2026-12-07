import { useState } from "react"

import { ConfirmDelete } from "@/app/ConfirmDelete"
import { Input } from "@/components/ui/input"
import { DeletionNotes } from "@/shell/DeletionNotes"
import { DetailSections } from "@/shell/DetailSections"
import type { PaneProps } from "@/shell/module"
import type { Model } from "@/api/types"
import {
  closesSelection,
  goingWith,
  whatGoesWith,
  whatGoesWithEnvironment,
} from "./deletion"
import { ElementForm } from "./ElementForm"
import { EnvironmentForm } from "./EnvironmentForm"
import { GroupForm } from "./GroupForm"
import { ELEMENT_SUBJECT, kindInfo } from "./kinds"
import { ModelTree } from "./ModelTree"
import { Overview } from "./Overview"
import { RelationshipForm } from "./RelationshipForm"
import { Relationships } from "./Relationships"
import {
  useElementMutations,
  useEnvironmentMutations,
  useGroupMutations,
} from "./queries"
import { copyText, referenceOf } from "./reference"
import { buildTree, type TreeNode } from "./tree"
import { useModel, type Selection } from "./useModel"

/** The left pane: the model as a tree, with a filter. */
export function ModelList({ workspace }: PaneProps) {
  const { model, loading, selection, selectedKey, clear } = useModel(workspace)
  const [filter, setFilter] = useState("")
  const [deleting, setDeleting] = useState<TreeNode | null>(null)
  const elements = useElementMutations(workspace)
  const groups = useGroupMutations(workspace)
  const environments = useEnvironmentMutations(workspace)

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

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-2">
        <Input
          type="search"
          aria-label="Filter elements"
          placeholder="Filter elements…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      {model ? (
        <ModelTree
          sections={buildTree(model, filter)}
          selectedKey={selectedKey}
          filtering={filter.trim() !== ""}
          onCopy={copy}
          onDelete={(node) => {
            elements.remove.reset()
            groups.remove.reset()
            environments.remove.reset()
            setDeleting(node)
          }}
        />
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
            const closes = model
              ? closesSelection(model, deleting!, selection)
              : false
            subject.run(() => {
              setDeleting(null)
              if (closes) clear()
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

export function ModelMain({ workspace }: PaneProps) {
  const { model, loading, selection } = useModel(workspace)
  return (
    <Overview
      model={model}
      loading={loading}
      selectedId={selection.type === "element" ? selection.element.id : null}
    />
  )
}

export function ModelDetails({ workspace }: PaneProps) {
  const { model, loading, selection, select, clear } = useModel(workspace)

  if (model && selection.type === "new") {
    if (selection.what === "relationship") {
      return (
        <RelationshipForm
          key={`new:relationship:${selection.source ?? ""}`}
          workspace={workspace}
          model={model}
          source={selection.source}
          onCreated={(created) => select("relationship", created.id)}
          onDeleted={clear}
          onCancel={clear}
        />
      )
    }
    if (selection.what === "environment") {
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
    if (selection.what === "group") {
      return (
        <GroupForm
          key={`new:group:${selection.parent ?? ""}`}
          workspace={workspace}
          model={model}
          parent={selection.parent}
          onCreated={(created) => select("group", created.id)}
          onDeleted={clear}
          onCancel={clear}
        />
      )
    }
    return (
      <ElementForm
        key={`new:${selection.what}:${selection.parent ?? ""}:${selection.external ?? ""}:${selection.group ?? ""}:${selection.environment ?? ""}`}
        workspace={workspace}
        model={model}
        info={kindInfo(selection.what)!}
        defaults={{
          parent: selection.parent,
          external: selection.external,
          group: selection.group,
          environment: selection.environment,
        }}
        onCreated={(created) => select("element", created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (model && selection.type === "element") {
    const { element } = selection
    return (
      <ElementForm
        key={element.id}
        workspace={workspace}
        model={model}
        info={kindInfo(element.kind)!}
        element={element}
        onCreated={(created) => select("element", created.id)}
        onDeleted={clear}
        onCancel={clear}
      >
        <Relationships model={model} element={element} />
        <DetailSections
          workspace={workspace}
          subject={ELEMENT_SUBJECT}
          subjectId={element.id}
        />
      </ElementForm>
    )
  }
  if (model && selection.type === "relationship") {
    const { relationship } = selection
    return (
      <RelationshipForm
        key={relationship.id}
        workspace={workspace}
        model={model}
        relationship={relationship}
        onCreated={(created) => select("relationship", created.id)}
        onDeleted={clear}
        onCancel={clear}
      />
    )
  }
  if (model && selection.type === "group") {
    const { group } = selection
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
  if (model && selection.type === "environment") {
    const { environment } = selection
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
      {detailsPlaceholder(model, loading, selection)}
    </p>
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
