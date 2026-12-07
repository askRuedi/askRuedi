import type {
  Element,
  Model,
  Relationship,
  View,
  ViewDetail,
  ViewKind,
  ViewLine,
} from "@/api/types"
import { element, relationship } from "../model/testModel"

/** Builders for the views the tests work on. Not part of the app. */
let counter = 0

/** A view of the workspace, without its contents. */
export function view(
  kind: ViewKind,
  name: string,
  scope: Element | null = null,
  more: Partial<View> = {}
): View {
  counter += 1
  return {
    id: `view-${counter}`,
    workspace: "acme",
    kind,
    scope: scope?.id ?? null,
    name,
    description: null,
    createdAt: "2026-12-07T10:00:00Z",
    updatedAt: "2026-12-07T10:00:00Z",
    version: 1,
    ...more,
  }
}

/**
 * The shop the Views tests share with the backend's: people, three systems, the containers
 * and components of Online Store, and relationships r1 to r9.
 */
export function shop() {
  const shopper = element("person", "Shopper", { external: true })
  const support = element("person", "Support Agent")
  const store = element("software_system", "Online Store")
  const web = element("container", "Web App", { parent: store.id })
  const orders = element("container", "Order Service", { parent: store.id })
  const ordersDb = element("container", "Orders DB", {
    parent: store.id,
    containerType: "database",
  })
  const checkout = element("component", "Checkout Controller", {
    parent: orders.id,
  })
  const paymentClient = element("component", "Payment Client", {
    parent: orders.id,
  })
  const backOffice = element("software_system", "Back Office")
  const adminUi = element("container", "Admin UI", { parent: backOffice.id })
  const provider = element("software_system", "Payment Provider", {
    external: true,
  })
  const mail = element("software_system", "Mail Service", { external: true })

  const r1 = relationship(shopper, web, { description: "browses" })
  const r2 = relationship(web, orders, { description: "places orders" })
  const r3 = relationship(checkout, ordersDb, { description: "stores orders" })
  const r4 = relationship(paymentClient, provider, {
    description: "takes payments via",
  })
  const r5 = relationship(support, adminUi, { description: "handles cases" })
  const r6 = relationship(adminUi, orders, { description: "reads orders" })
  const r7 = relationship(store, provider, { description: "settles with" })
  const r8 = relationship(checkout, paymentClient, {
    description: "delegates to",
  })
  const r9 = relationship(web, checkout, { description: "submits checkout" })

  const relationships: Relationship[] = [r1, r2, r3, r4, r5, r6, r7, r8, r9]
  const model: Model = {
    elements: [
      shopper,
      support,
      store,
      web,
      orders,
      ordersDb,
      checkout,
      paymentClient,
      backOffice,
      adminUi,
      provider,
      mail,
    ],
    relationships,
    groups: [],
    deploymentEnvironments: [],
  }
  return {
    model,
    shopper,
    support,
    store,
    web,
    orders,
    ordersDb,
    checkout,
    paymentClient,
    backOffice,
    adminUi,
    provider,
    mail,
    r1,
    r2,
    r3,
    r4,
    r5,
    r6,
    r7,
    r8,
    r9,
  }
}

function line(
  source: Element,
  target: Element,
  relationships: Relationship[],
  derived: boolean
): ViewLine {
  return {
    id: derived ? `derived:${source.id}:${target.id}` : relationships[0].id,
    source: source.id,
    target: target.id,
    relationships: relationships.map((r) => r.id),
    derived,
    sourceSide: null,
    targetSide: null,
  }
}

/** The container diagram of Online Store, in full, as the server answers it. */
export function containerView() {
  const s = shop()
  const on = [s.web, s.orders, s.ordersDb, s.shopper, s.provider, s.backOffice]
  const detail: ViewDetail = {
    ...view("container", "Online Store: containers", s.store),
    cardWidth: 240,
    cardHeight: 128,
    elements: on.map((e, i) => ({ element: e.id, x: i * 300, y: 0 })),
    lines: [
      line(s.shopper, s.web, [s.r1], false),
      line(s.web, s.orders, [s.r2], false),
      line(s.orders, s.ordersDb, [s.r3], true),
      line(s.orders, s.provider, [s.r4], true),
      line(s.backOffice, s.orders, [s.r6], true),
    ],
    pending: { add: [], remove: [], conflicts: [] },
  }
  return { ...s, detail }
}

/**
 * The component diagram of Order Service, as the server answers it: its two components in a
 * row, Web App above them, Orders DB below and Payment Provider beside them.
 */
export function componentView() {
  const s = shop()
  const at = (e: Element, x: number, y: number) => ({ element: e.id, x, y })
  const detail: ViewDetail = {
    ...view("component", "Order Service: components", s.orders),
    cardWidth: 240,
    cardHeight: 128,
    elements: [
      at(s.web, 0, 0),
      at(s.checkout, 300, 200),
      at(s.paymentClient, 600, 200),
      at(s.ordersDb, 300, 450),
      at(s.provider, 1000, 200),
    ],
    lines: [
      line(s.web, s.checkout, [s.r9], false),
      line(s.checkout, s.paymentClient, [s.r8], false),
      line(s.checkout, s.ordersDb, [s.r3], false),
      line(s.paymentClient, s.provider, [s.r4], false),
    ],
    pending: { add: [], remove: [], conflicts: [] },
  }
  return { ...s, detail }
}
