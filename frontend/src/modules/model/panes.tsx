import { DetailSections } from "@/shell/DetailSections"
import type { PaneProps } from "@/shell/module"
import { Explorer } from "./Explorer"
import { Inspector } from "./Inspector"
import { Overview } from "./Overview"
import { useModel } from "./useModel"

/** What other modules call the things of this module when they add sections to their details. */
export const ELEMENT_SUBJECT = "element"

export function ModelList({ workspace }: PaneProps) {
  const model = useModel(workspace)
  return (
    <Explorer
      groups={model.groups}
      selectedId={model.selectedId}
      onAdd={(info) => model.add(info.kind)}
    />
  )
}

export function ModelMain({ workspace }: PaneProps) {
  const model = useModel(workspace)
  return <Overview groups={model.groups} selectedId={model.selectedId} />
}

export function ModelDetails({ workspace }: PaneProps) {
  const model = useModel(workspace)
  const { adding, selected, selectedGroup } = model

  if (adding) {
    return (
      <Inspector
        key={`new:${adding.kind}`}
        workspace={workspace}
        info={adding}
        onCreated={(element) => model.select(element.id)}
        onDeleted={model.clear}
        onCancel={model.clear}
      />
    )
  }
  if (selected && selectedGroup) {
    return (
      <Inspector
        key={selected.id}
        workspace={workspace}
        info={selectedGroup.info}
        element={selected}
        onCreated={(element) => model.select(element.id)}
        onDeleted={model.clear}
        onCancel={model.clear}
      >
        <DetailSections
          workspace={workspace}
          subject={ELEMENT_SUBJECT}
          subjectId={selected.id}
        />
      </Inspector>
    )
  }
  return (
    <p className="p-4 text-sm text-muted-foreground">
      {model.selectedId
        ? model.loading
          ? "Loading…"
          : "This element is not in the workspace. It may have been deleted."
        : "Select an element to see and edit it, or add one with the + buttons on the left."}
    </p>
  )
}
