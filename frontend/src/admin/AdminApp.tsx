import { Resource } from "ra-core"
import polyglotI18nProvider from "ra-i18n-polyglot"
import englishMessages from "ra-language-english"
import {
  AppWindowIcon,
  ArrowRightLeftIcon,
  BoxIcon,
  FolderIcon,
  GroupIcon,
  PuzzleIcon,
  UserIcon,
} from "lucide-react"

import { Admin } from "@/components/admin/admin"
import { AdminLayout } from "./AdminLayout"
import { ELEMENTS, ruediDataProvider, WORKSPACES } from "./dataProvider"
import {
  ComponentCreate,
  ComponentEdit,
  ComponentList,
  ContainerCreate,
  ContainerEdit,
  ContainerList,
  GroupCreate,
  GroupEdit,
  GroupList,
  RelationshipCreate,
  RelationshipEdit,
  RelationshipList,
} from "./modelResources"
import {
  ElementCreate,
  ElementList,
  PersonEdit,
  SoftwareSystemEdit,
  WorkspaceCreate,
  WorkspaceEdit,
  WorkspaceList,
} from "./resources"
import { selectedWorkspace } from "./workspaceStore"

const dataProvider = ruediDataProvider(selectedWorkspace.get)

const i18nProvider = polyglotI18nProvider(
  () => ({
    ...englishMessages,
    resources: {
      workspaces: { name: "Workspace |||| Workspaces" },
      people: { name: "Person |||| People" },
      "software-systems": { name: "Software System |||| Software Systems" },
      containers: { name: "Container |||| Containers" },
      components: { name: "Component |||| Components" },
      relationships: { name: "Relationship |||| Relationships" },
      groups: { name: "Group |||| Groups" },
    },
  }),
  "en",
  [{ name: "en", value: "English" }],
  { allowMissing: true }
)

/** The admin at /admin: react-admin's core with the kit's shadcn components. */
export default function AdminApp() {
  return (
    <Admin
      basename="/admin"
      dataProvider={dataProvider}
      i18nProvider={i18nProvider}
      layout={AdminLayout}
      title="askRuedi admin"
      // The kit would otherwise report this installation's host name to its makers.
      disableTelemetry
    >
      <Resource
        name={WORKSPACES}
        icon={FolderIcon}
        list={WorkspaceList}
        create={WorkspaceCreate}
        edit={WorkspaceEdit}
        recordRepresentation="name"
      />
      <Resource
        name="people"
        icon={UserIcon}
        list={ElementList}
        create={ElementCreate}
        edit={PersonEdit}
        recordRepresentation="name"
      />
      <Resource
        name="software-systems"
        icon={BoxIcon}
        list={ElementList}
        create={ElementCreate}
        edit={SoftwareSystemEdit}
        recordRepresentation="name"
      />
      <Resource
        name="containers"
        icon={AppWindowIcon}
        list={ContainerList}
        create={ContainerCreate}
        edit={ContainerEdit}
        recordRepresentation="name"
      />
      <Resource
        name="components"
        icon={PuzzleIcon}
        list={ComponentList}
        create={ComponentCreate}
        edit={ComponentEdit}
        recordRepresentation="name"
      />
      <Resource
        name="relationships"
        icon={ArrowRightLeftIcon}
        list={RelationshipList}
        create={RelationshipCreate}
        edit={RelationshipEdit}
      />
      <Resource
        name="groups"
        icon={GroupIcon}
        list={GroupList}
        create={GroupCreate}
        edit={GroupEdit}
        recordRepresentation="name"
      />
      {/* Elements of any kind, to refer to; they have no screens of their own. */}
      <Resource name={ELEMENTS} recordRepresentation="name" />
    </Admin>
  )
}
