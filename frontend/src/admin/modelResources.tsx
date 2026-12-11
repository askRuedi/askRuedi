import { Create } from "@/components/admin/create"
import { DataTable } from "@/components/admin/data-table"
import { DateField } from "@/components/admin/date-field"
import { List } from "@/components/admin/list"
import { ReferenceField } from "@/components/admin/reference-field"
import { ReferenceInput } from "@/components/admin/reference-input"
import { AutocompleteInput } from "@/components/admin/autocomplete-input"
import { SearchInput } from "@/components/admin/search-input"
import { SelectInput } from "@/components/admin/select-input"
import { SimpleForm } from "@/components/admin/simple-form"
import { TextInput } from "@/components/admin/text-input"
import { useInput } from "ra-core"

import { BASE_COLOURS } from "@/app/colours"
import { Label } from "@/components/ui/label"
import { TechnologyPicker } from "@/modules/technology/TechnologyPicker"
import { ELEMENTS } from "./dataProvider"
import { useSelectedWorkspace } from "./workspaceStore"
import { listActions, rowActions, RuediEdit } from "./resources"

// The admin's screens for the model beyond people and software systems. What refers to
// another record (a parent, the ends of a relationship) is picked from that record's list.

const updated = (
  <DataTable.Col source="updatedAt" label="Updated">
    <DateField source="updatedAt" showTime />
  </DataTable.Col>
)

/** The record's technologies, picked from the workspace's catalogue with the picker the app uses. */
function TechnologiesInput({ shown }: { shown: number }) {
  const workspace = useSelectedWorkspace()
  const { field, id } = useInput({ source: "technologies" })
  if (!workspace) return null
  return (
    <div className="grid w-full gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        Technologies
      </Label>
      <TechnologyPicker
        id={id}
        aria-labelledby={`${id}-label`}
        workspace={workspace}
        value={field.value ?? []}
        onChange={field.onChange}
        shown={shown}
      />
    </div>
  )
}

/** Picks one record of `reference` by typing part of its name. */
export function Pick({
  source,
  reference,
  label,
  alwaysOn,
  filter,
}: {
  source: string
  reference: string
  label: string
  /** As a list filter: shown without having to be added. */
  alwaysOn?: boolean
  /** Narrows what can be picked. */
  filter?: Record<string, string>
}) {
  return (
    <ReferenceInput
      source={source}
      reference={reference}
      alwaysOn={alwaysOn}
      filter={filter}
    >
      <AutocompleteInput
        label={label}
        optionText={
          reference === ELEMENTS
            ? (record: { name: string; kind: string }) =>
                `${record.name} (${record.kind.replace("_", " ")})`
            : "name"
        }
      />
    </ReferenceInput>
  )
}

// Containers and components: an element with a technology, inside a parent.

type Nested = {
  /** For example "container". */
  what: string
  /** The resource its parent comes from, and what to call it. */
  parent: string
  parentLabel: string
}

const CONTAINER: Nested = {
  what: "container",
  parent: "software-systems",
  parentLabel: "Software system",
}
const COMPONENT: Nested = {
  what: "component",
  parent: "containers",
  parentLabel: "Container",
}

function NestedList({ parent, parentLabel }: Nested) {
  return (
    <List
      sort={{ field: "name", order: "ASC" }}
      perPage={25}
      filters={[
        <SearchInput source="q" alwaysOn />,
        <Pick
          source="parent"
          reference={parent}
          label={parentLabel}
          alwaysOn
        />,
      ]}
      actions={listActions}
    >
      <DataTable bulkActionButtons={false}>
        <DataTable.Col source="name" />
        <DataTable.Col source="parent" label={parentLabel} disableSort>
          <ReferenceField source="parent" reference={parent} link={false} />
        </DataTable.Col>
        <DataTable.Col source="technology" label="Technologies" disableSort />
        <DataTable.Col source="description" disableSort />
        {updated}
        <DataTable.Col>{rowActions}</DataTable.Col>
      </DataTable>
    </List>
  )
}

function nestedInputs({ parent, parentLabel }: Nested) {
  return (
    <>
      <TextInput source="name" />
      <TextInput source="description" multiline />
      <TechnologiesInput shown={3} />
      <Pick source="parent" reference={parent} label={parentLabel} />
      <Pick source="group" reference="groups" label="Group" />
    </>
  )
}

const NestedCreate = (nested: Nested) => (
  <Create redirect="list">
    <SimpleForm>{nestedInputs(nested)}</SimpleForm>
  </Create>
)

const NestedEdit = (nested: Nested) => (
  <RuediEdit what={nested.what}>
    <SimpleForm>{nestedInputs(nested)}</SimpleForm>
  </RuediEdit>
)

export const ContainerList = () => <NestedList {...CONTAINER} />
export const ContainerCreate = () => <NestedCreate {...CONTAINER} />
export const ContainerEdit = () => <NestedEdit {...CONTAINER} />
export const ComponentList = () => <NestedList {...COMPONENT} />
export const ComponentCreate = () => <NestedCreate {...COMPONENT} />
export const ComponentEdit = () => <NestedEdit {...COMPONENT} />

// Relationships: from one element of any kind to another.

export const RelationshipList = () => (
  <List
    sort={{ field: "description", order: "ASC" }}
    perPage={25}
    filters={[
      <SearchInput source="q" alwaysOn />,
      <Pick
        source="element"
        reference={ELEMENTS}
        label="Starts or ends at"
        alwaysOn
      />,
    ]}
    actions={listActions}
  >
    <DataTable bulkActionButtons={false}>
      <DataTable.Col source="source" disableSort>
        <ReferenceField source="source" reference={ELEMENTS} link={false} />
      </DataTable.Col>
      <DataTable.Col source="target" disableSort>
        <ReferenceField source="target" reference={ELEMENTS} link={false} />
      </DataTable.Col>
      <DataTable.Col source="description" />
      <DataTable.Col source="technology" label="Technologies" disableSort />
      {updated}
      <DataTable.Col>{rowActions}</DataTable.Col>
    </DataTable>
  </List>
)

const relationshipInputs = (
  <>
    <Pick source="source" reference={ELEMENTS} label="Source" />
    <Pick source="target" reference={ELEMENTS} label="Target" />
    <TextInput
      source="description"
      multiline
      helperText="What the source does with the target, for example: Places orders using"
    />
    <TechnologiesInput shown={2} />
  </>
)

export const RelationshipCreate = () => (
  <Create redirect="list">
    <SimpleForm>{relationshipInputs}</SimpleForm>
  </Create>
)

export const RelationshipEdit = () => (
  <RuediEdit what="relationship">
    <SimpleForm>{relationshipInputs}</SimpleForm>
  </RuediEdit>
)

// Groups: a name, for the workspace's people and systems or for the children of one element.

const groupColour = (
  <SelectInput
    source="colour"
    choices={BASE_COLOURS.map((c) => ({ id: c.value, name: c.label }))}
    emptyText="The workspace's colour"
    helperText="The elements in the group are drawn in shades of it. External elements stay grey."
  />
)

export const GroupList = () => (
  <List
    sort={{ field: "name", order: "ASC" }}
    perPage={25}
    filters={[<SearchInput source="q" alwaysOn />]}
    actions={listActions}
  >
    <DataTable bulkActionButtons={false}>
      <DataTable.Col source="name" />
      <DataTable.Col source="parent" label="Groups the children of" disableSort>
        <ReferenceField
          source="parent"
          reference={ELEMENTS}
          link={false}
          empty="The workspace: people and software systems"
        />
      </DataTable.Col>
      {updated}
      <DataTable.Col>{rowActions}</DataTable.Col>
    </DataTable>
  </List>
)

export const GroupCreate = () => (
  <Create redirect="list">
    <SimpleForm>
      <TextInput source="name" />
      <Pick
        source="parent"
        reference={ELEMENTS}
        label="Software system or container whose children it groups (empty: people and software systems)"
      />
      {groupColour}
    </SimpleForm>
  </Create>
)

export const GroupEdit = () => (
  <RuediEdit what="group">
    <SimpleForm>
      <TextInput
        source="name"
        helperText="What a group holds cannot be changed."
      />
      {groupColour}
    </SimpleForm>
  </RuediEdit>
)
