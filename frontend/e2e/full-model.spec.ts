import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test"

import { pickTechnology } from "./technology.ts"
import { chooseOption } from "./select.ts"

const WORKSPACE = "full-model"

/** Calls one MCP tool the way an agent's client does: initialize, then tools/call. */
async function callTool(
  request: APIRequestContext,
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  }
  const rpc = async (
    body: Record<string, unknown>,
    session?: string
  ): Promise<{ session?: string; result?: unknown }> => {
    const response = await request.post("/mcp", {
      headers: session ? { ...headers, "Mcp-Session-Id": session } : headers,
      data: { jsonrpc: "2.0", ...body },
    })
    expect(response.ok(), `MCP ${String(body.method)}`).toBeTruthy()
    const text = await response.text()
    // The answer is plain JSON or one server-sent event carrying it.
    const json = text.startsWith("{")
      ? text
      : (text.split("\n").find((line) => line.startsWith("data:")) ?? "")
          .slice(5)
          .trim()
    return {
      session: response.headers()["mcp-session-id"],
      result: json ? JSON.parse(json).result : undefined,
    }
  }
  const { session } = await rpc({
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ruedi-e2e", version: "1" },
    },
  })
  await rpc({ method: "notifications/initialized" }, session)
  const { result } = await rpc(
    { id: 2, method: "tools/call", params: { name, arguments: args } },
    session
  )
  return (result as { content: { text: string }[] }).content[0].text
}

/** Hovers a row of the tree so its actions show, then picks from its + menu. */
async function addInside(page: Page, tree: Locator, row: string, what: string) {
  await tree
    .getByRole("link", { name: new RegExp(`^${row}`) })
    .first()
    .hover()
  const trigger = tree.getByRole("button", {
    name: `Add to ${row}`,
    exact: true,
  })
  await trigger.click()
  const item = page.getByRole("menuitem", { name: what, exact: true })
  // Let the menu's opening animation end before measuring where it is.
  await page
    .getByRole("menu")
    .evaluate((menu) =>
      Promise.all(
        menu
          .getAnimations({ subtree: true })
          .map((a: { finished: Promise<unknown> }) => a.finished)
      )
    )
  // Move to the item the way a person does: the pointer leaves the row on its way. The
  // menu must stay where it opened, next to its + button (below it, or above it when
  // there is no room below).
  const anchor = (await trigger.boundingBox())!
  const target = (await item.boundingBox())!
  await page.mouse.move(target.x + 10, target.y + target.height / 2, {
    steps: 10,
  })
  const after = (await item.boundingBox())!
  expect(Math.abs(after.y - target.y)).toBeLessThan(2)
  expect(Math.abs(after.y - anchor.y)).toBeLessThan(200)
  expect(Math.abs(after.x - anchor.x)).toBeLessThan(250)
  await expect(trigger).toBeVisible()
  await item.click()
  // The empty form must be there before the caller types: the last element's form is
  // still shown for a moment.
  await expect(
    page
      .getByRole("complementary", { name: "Details" })
      .getByRole("heading", { name: /^New / })
  ).toBeVisible()
}

/** Opens one of the form's searchable lists of elements. */
async function openPicker(details: Locator, field: string) {
  await details.getByRole("combobox", { name: new RegExp(`^${field}`) }).click()
}

/** Chooses an element, by its full path, in one of the form's searchable lists. */
async function choose(
  page: Page,
  details: Locator,
  field: string,
  label: string
) {
  await openPicker(details, field)
  await page.getByRole("option", { name: label, exact: true }).click()
}

async function save(page: Page, details: Locator) {
  await details.getByRole("button", { name: "Save" }).click()
  await expect(page).toHaveURL(/[?&](element|relationship|group|environment)=/)
}

test("a model is built in the app and read back through REST and MCP", async ({
  page,
  request,
}) => {
  const created = await request.post("/api/workspaces", {
    data: { name: "Full model", key: WORKSPACE },
  })
  expect(created.status()).toBe(201)

  await page.goto(`/w/${WORKSPACE}/model`)
  const tree = page.getByRole("navigation", { name: "Elements" })
  const details = page.getByRole("complementary", { name: "Details" })

  // A person and a software system, from the + of their sections.
  await tree.getByRole("link", { name: "Add person", exact: true }).click()
  await details.getByLabel("Name").fill("Shopper")
  await details.getByRole("checkbox", { name: "External" }).click()
  await save(page, details)
  await expect(tree.getByRole("link", { name: /^Shopper/ })).toBeVisible()

  // A section's + goes straight to the form of its own kind.
  await tree
    .getByRole("link", { name: "Add internal system", exact: true })
    .click()
  await expect(details.getByText("New internal system")).toBeVisible()
  await details.getByLabel("Name").fill("Online Store")
  await save(page, details)

  // A container inside the system and a component inside the container, from the rows' own +.
  await addInside(page, tree, "Online Store", "Container")
  await expect(details.getByLabel("Parent")).toContainText("Online Store")
  await details.getByLabel("Name").fill("Web App")
  await pickTechnology(details, "React")
  await save(page, details)
  await expect(tree.getByRole("link", { name: /^Web App/ })).toContainText(
    "React"
  )

  await addInside(page, tree, "Web App", "Component")
  await details.getByLabel("Name").fill("Basket")
  await save(page, details)
  await expect(tree.getByRole("link", { name: /^Basket/ })).toBeVisible()

  // A group for the system's containers, and the container put into it.
  await addInside(page, tree, "Online Store", "Group")
  await details.getByLabel("Name").fill("Storefront")
  await save(page, details)
  await tree.getByRole("link", { name: /^Web App/ }).click()
  await chooseOption(details.getByLabel("Group"), "Storefront")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("status")).toHaveText("Saved")
  // The group is a folder inside its system, with the container inside it.
  await expect(tree.getByRole("link", { name: /^Storefront/ })).toHaveCount(1)
  await tree.getByRole("button", { name: "Fold Storefront" }).click()
  await expect(tree.getByRole("link", { name: /^Web App/ })).toBeHidden()
  await tree.getByRole("button", { name: "Unfold Storefront" }).click()
  await expect(tree.getByRole("link", { name: /^Web App/ })).toBeVisible()
  await tree.getByRole("link", { name: /^Storefront/ }).click()
  await expect(details.getByRole("link", { name: "Web App" })).toBeVisible()
  // The group is given a colour: its container, and the component inside, are drawn in it.
  // The radio itself is not to be seen: its swatch is what is clicked.
  await details.locator("label").filter({ hasText: "Teal" }).click()
  await expect(details.getByRole("radio", { name: "Teal" })).toBeChecked()
  await save(page, details)
  for (const name of [/^Web App/, /^Basket/]) {
    await expect(
      tree.getByRole("link", { name }).locator(".c4-tint-teal")
    ).toHaveCount(1)
  }
  await expect(
    tree.getByRole("link", { name: /^Online Store/ }).locator(".c4-tint")
  ).toHaveCount(0)

  // Folding the system hides what is inside it; the filter shows it again.
  await tree.getByRole("button", { name: "Fold Online Store" }).click()
  await expect(tree.getByRole("link", { name: /^Web App/ })).toBeHidden()
  await page.getByRole("searchbox", { name: "Filter elements" }).fill("bask")
  await expect(tree.getByRole("link", { name: /^Basket/ })).toBeVisible()
  await expect(tree.getByRole("link", { name: /^Shopper/ })).toBeHidden()
  await page.getByRole("searchbox", { name: "Filter elements" }).fill("")
  await tree.getByRole("button", { name: "Unfold Online Store" }).click()

  // A relationship from the person to the container, started from the person.
  await tree.getByRole("link", { name: /^Shopper/ }).click()
  await details.getByRole("link", { name: "Add relationship" }).click()
  await expect(
    details.getByRole("combobox", { name: /^Source/ })
  ).toContainText("Shopper")
  await choose(page, details, "Target", "Online Store / Web App")
  await details.getByLabel("Description").fill("Buys books")
  await pickTechnology(details, "HTTPS")
  await save(page, details)

  // It shows at the other end as incoming.
  await tree.getByRole("link", { name: /^Web App/ }).click()
  await expect(details.getByLabel("Name")).toHaveValue("Web App")
  await expect(details.getByText("Incoming")).toBeVisible()
  await expect(details.getByRole("link", { name: /Shopper/ })).toContainText(
    "Buys books [HTTPS]"
  )

  // The container's own system is not offered as a target; the server would refuse it.
  await details.getByRole("link", { name: "Add relationship" }).click()
  await openPicker(details, "Target")
  await expect(
    page.getByRole("option", { name: "Shopper", exact: true })
  ).toHaveCount(1)
  await expect(
    page.getByRole("option", { name: "Online Store", exact: true })
  ).toHaveCount(0)
  await page.keyboard.press("Escape")
  await details.getByRole("button", { name: "Cancel" }).click()

  // Deployment: an environment, nested nodes, an instance of the container and a load balancer.
  await tree
    .getByRole("link", { name: "Add deployment environment", exact: true })
    .click()
  await details.getByLabel("Name").fill("Live")
  await details.getByLabel("Description").fill("Production")
  await save(page, details)
  await tree.getByRole("link", { name: /^Live/ }).hover()
  await tree
    .getByRole("link", { name: "Add deployment node to Live", exact: true })
    .click()
  await details.getByLabel("Name").fill("AWS")
  await save(page, details)
  await addInside(page, tree, "AWS", "Deployment node")
  await details.getByLabel("Name").fill("EKS")
  await pickTechnology(details, "Kubernetes")
  await details.getByLabel("Instances").fill("3")
  await save(page, details)
  await expect(tree.getByRole("link", { name: /^EKS/ })).toContainText(
    "Kubernetes × 3"
  )
  await addInside(page, tree, "EKS", "Container instance")
  await chooseOption(
    details.getByLabel("Instance of"),
    "Online Store / Web App"
  )
  await save(page, details)
  await expect(tree.getByRole("link", { name: /^Web App/ })).toHaveCount(2)
  await addInside(page, tree, "AWS", "Infrastructure node")
  await details.getByLabel("Name").fill("Load balancer")
  await save(page, details)

  // The load balancer forwards to the instance. Only what it may point at is offered.
  await details.getByRole("link", { name: "Add relationship" }).click()
  await openPicker(details, "Target")
  await expect(
    page.getByRole("option", { name: "Shopper", exact: true })
  ).toHaveCount(0)
  await page
    .getByRole("option", { name: "Live / AWS / EKS / Web App", exact: true })
    .click()
  await details.getByLabel("Description").fill("Forwards requests to")
  await save(page, details)

  // An instance count that is not a number or a range is refused at its field.
  await tree.getByRole("link", { name: /^EKS/ }).click()
  await details.getByLabel("Instances").fill("lots")
  await details.getByRole("button", { name: "Save" }).click()
  await expect(details.getByRole("alert")).toContainText("Instances")
  await details.getByLabel("Instances").fill("3")

  await page.screenshot({ path: "test-results/full-model.png" })

  // The same model through REST.
  const model = await (
    await request.get(`/api/workspaces/${WORKSPACE}/model`)
  ).json()
  expect(
    model.elements.map((e: { kind: string; name: string }) => [e.kind, e.name])
  ).toEqual([
    ["person", "Shopper"],
    ["software_system", "Online Store"],
    ["container", "Web App"],
    ["component", "Basket"],
    ["deployment_node", "AWS"],
    ["deployment_node", "EKS"],
    ["infrastructure_node", "Load balancer"],
    ["container_instance", "Web App"],
  ])
  expect(
    model.deploymentEnvironments.map((e: { name: string }) => e.name)
  ).toEqual(["Live"])
  expect(model.relationships).toHaveLength(2)
  expect(model.groups.map((g: { name: string }) => g.name)).toEqual([
    "Storefront",
  ])
  expect(model.relationships[0]).toMatchObject({
    description: "Buys books",
    technology: "HTTPS",
  })

  // And through MCP.
  const outline = await callTool(request, "model_outline", {
    workspace: WORKSPACE,
  })
  expect(outline).toMatch(
    /- group Storefront id=\S+ version=2 colour=teal\n\s+- container Web App \[React\]/
  )
  expect(outline).toContain(
    "- Shopper -> Online Store / Web App | Buys books [HTTPS]"
  )

  expect(outline).toContain("deployment_environment Live")
  expect(outline).toContain("- deployment_node EKS [Kubernetes] x 3")
  expect(outline).toContain("- container_instance of Online Store / Web App")
  expect(outline).toContain(
    "- Live / AWS / Load balancer -> Live / AWS / EKS / Web App | Forwards requests to"
  )

  // The admin lists the same records, naming what they refer to.
  await page.evaluate(
    (key) => localStorage.setItem("ruedi.admin.workspace", key),
    WORKSPACE
  )
  await page.goto("/admin/containers")
  const containerRow = page.getByRole("row", { name: /Web App/ })
  await expect(containerRow).toContainText("Online Store")
  await expect(containerRow).toContainText("React")
  await page.goto("/admin/relationships")
  const relationshipRow = page.getByRole("row", { name: /Buys books/ })
  await expect(relationshipRow).toContainText("Shopper")
  await expect(relationshipRow).toContainText("Web App")
  await page.goto("/admin/groups")
  await expect(page.getByRole("row", { name: /Storefront/ })).toContainText(
    "Online Store"
  )
  await page.goto("/admin/components")
  await expect(
    page.getByRole("cell", { name: "Basket", exact: true })
  ).toBeVisible()
  await page.screenshot({ path: "test-results/admin-components.png" })
  await page.goto(`/w/${WORKSPACE}/model`)

  // Deleting the system says what goes with it, and takes it.
  await tree
    .getByRole("link", { name: /^Online Store/ })
    .first()
    .hover()
  await tree.getByRole("button", { name: "Delete Online Store" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toContainText(
    "This also deletes 1 container, 1 component, 1 group, 1 container instance and 2 relationships."
  )
  await dialog.getByRole("button", { name: "Delete" }).click()
  await expect(tree.getByRole("link", { name: /^Online Store/ })).toHaveCount(0)
  const after = await (
    await request.get(`/api/workspaces/${WORKSPACE}/model`)
  ).json()
  expect(after.elements.map((e: { name: string }) => e.name).sort()).toEqual([
    "AWS",
    "EKS",
    "Load balancer",
    "Shopper",
  ])
  expect(after.relationships).toHaveLength(0)
  expect(after.groups).toHaveLength(0)

  // Deleting the environment takes the deployment with it.
  await tree.getByRole("link", { name: /^Live/ }).hover()
  await tree.getByRole("button", { name: "Delete Live" }).click()
  await expect(dialog).toContainText(
    "This also deletes 2 deployment nodes and 1 infrastructure node."
  )
  await dialog.getByRole("button", { name: "Delete" }).click()
  await expect(tree.getByRole("link", { name: /^Live/ })).toHaveCount(0)
  const last = await (
    await request.get(`/api/workspaces/${WORKSPACE}/model`)
  ).json()
  expect(last.elements).toHaveLength(1)
  expect(last.deploymentEnvironments).toHaveLength(0)
})
