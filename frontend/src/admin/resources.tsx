import { useState, type ReactNode } from "react"
import { useEditContext, useNotify, type HttpError } from "ra-core"

import { StaleNotice } from "@/app/form"
import { AutocompleteInput } from "@/components/admin/autocomplete-input"
import { BooleanField } from "@/components/admin/boolean-field"
import { BooleanInput } from "@/components/admin/boolean-input"
import { Create } from "@/components/admin/create"
import { CreateButton } from "@/components/admin/create-button"
import { DataTable } from "@/components/admin/data-table"
import { DateField } from "@/components/admin/date-field"
import { Edit } from "@/components/admin/edit"
import { EditButton } from "@/components/admin/edit-button"
import { List } from "@/components/admin/list"
import { ReferenceInput } from "@/components/admin/reference-input"
import { SearchInput } from "@/components/admin/search-input"
import { SelectInput } from "@/components/admin/select-input"
import { SimpleForm } from "@/components/admin/simple-form"
import { TextInput } from "@/components/admin/text-input"
import { BASE_COLOURS } from "@/app/colours"
import { ConfirmDeleteButton } from "./ConfirmDeleteButton"

const EXTERNAL_CHOICES = [
  { id: "false", name: "Internal" },
  { id: "true", name: "External" },
]

// The kit's default actions include an export, which asks for more rows than the API gives per page.
export const listActions = (
  <div className="flex items-center gap-2">
    <CreateButton />
  </div>
)

export const rowActions = (
  <div className="flex justify-end gap-2">
    <EditButton />
    <ConfirmDeleteButton />
  </div>
)

/**
 * An edit page that saves only once the server has agreed, deletes after asking, and
 * reports a stale version as "changed elsewhere" with a way to reload.
 */
export function RuediEdit({
  what,
  children,
}: {
  what: string
  children: ReactNode
}) {
  const [stale, setStale] = useState(false)
  const notify = useNotify()
  return (
    <Edit
      mutationMode="pessimistic"
      redirect="list"
      actions={<ConfirmDeleteButton />}
      mutationOptions={{
        onError: (error) => {
          const body = (error as HttpError).body
          if (body?.code === "stale_version") setStale(true)
          // Messages about fields appear at those fields; anything else is announced.
          else if (!body?.errors)
            notify((error as Error).message, { type: "error" })
        },
      }}
    >
      {stale ? <Stale what={what} onReloaded={() => setStale(false)} /> : null}
      {children}
    </Edit>
  )
}

function Stale({ what, onReloaded }: { what: string; onReloaded: () => void }) {
  const { refetch } = useEditContext()
  return (
    <div className="mb-4 max-w-lg">
      <StaleNotice what={what} onReload={() => refetch().then(onReloaded)} />
    </div>
  )
}

// Workspaces

export const WorkspaceList = () => (
  <List
    sort={{ field: "name", order: "ASC" }}
    perPage={25}
    filters={[<SearchInput source="q" alwaysOn />]}
    actions={listActions}
  >
    <DataTable bulkActionButtons={false}>
      <DataTable.Col source="name" />
      <DataTable.Col source="key" className="font-mono" />
      <DataTable.Col source="description" disableSort />
      <DataTable.Col source="updatedAt" label="Updated">
        <DateField source="updatedAt" showTime />
      </DataTable.Col>
      <DataTable.Col>{rowActions}</DataTable.Col>
    </DataTable>
  </List>
)

const workspaceColour = (
  <SelectInput
    source="colour"
    choices={BASE_COLOURS.map((c) => ({ id: c.value, name: c.label }))}
    emptyText="Green"
    helperText="The base colour of the workspace's elements. A group can have a colour of its own; external elements stay grey."
  />
)

export const WorkspaceCreate = () => (
  <Create redirect="list">
    <SimpleForm>
      <TextInput source="name" />
      <TextInput
        source="key"
        helperText="Used in addresses and by agents; it cannot be changed later. Leave empty to derive it from the name."
      />
      <TextInput source="description" multiline />
      {workspaceColour}
    </SimpleForm>
  </Create>
)

export const WorkspaceEdit = () => (
  <RuediEdit what="workspace">
    <SimpleForm>
      <TextInput source="name" />
      <TextInput
        source="key"
        readOnly
        helperText="The key cannot be changed."
      />
      <TextInput source="description" multiline />
      {workspaceColour}
    </SimpleForm>
  </RuediEdit>
)

// People and software systems: the same shape, each its own resource.

export const ElementList = () => (
  <List
    sort={{ field: "name", order: "ASC" }}
    perPage={25}
    filters={[
      <SearchInput source="q" alwaysOn />,
      <SelectInput
        source="external"
        choices={EXTERNAL_CHOICES}
        emptyText="Internal and external"
        alwaysOn
      />,
    ]}
    actions={listActions}
  >
    <DataTable bulkActionButtons={false}>
      <DataTable.Col source="name" />
      <DataTable.Col source="external" label="External">
        <BooleanField source="external" />
      </DataTable.Col>
      <DataTable.Col source="description" disableSort />
      <DataTable.Col source="updatedAt" label="Updated">
        <DateField source="updatedAt" showTime />
      </DataTable.Col>
      <DataTable.Col>{rowActions}</DataTable.Col>
    </DataTable>
  </List>
)

const elementInputs = (
  <>
    <TextInput source="name" />
    <TextInput source="description" multiline />
    <BooleanInput source="external" label="External" />
    <ReferenceInput
      source="group"
      reference="groups"
      filter={{ parent: "none" }}
    >
      <AutocompleteInput label="Group" optionText="name" />
    </ReferenceInput>
  </>
)

export const ElementCreate = () => (
  <Create redirect="list">
    <SimpleForm defaultValues={{ external: false }}>
      {elementInputs}
    </SimpleForm>
  </Create>
)

export const PersonEdit = () => (
  <RuediEdit what="person">
    <SimpleForm>{elementInputs}</SimpleForm>
  </RuediEdit>
)

export const SoftwareSystemEdit = () => (
  <RuediEdit what="software system">
    <SimpleForm>{elementInputs}</SimpleForm>
  </RuediEdit>
)
