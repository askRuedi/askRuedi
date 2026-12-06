import { expect, test } from "@playwright/test"

test("a person created in the admin can be edited in the workspace's inspector", async ({
  page,
  request,
}) => {
  // Create a workspace in the admin.
  await page.goto("/admin")
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible()
  await page.getByRole("link", { name: "Create" }).first().click()
  await page.getByLabel("Name").fill("Bookshop")
  await page.getByLabel("Key").fill("bookshop")
  await page.getByLabel("Description").fill("Created by the browser test")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(
    page.getByRole("cell", { name: "Bookshop", exact: true })
  ).toBeVisible()

  // Create a person in it, still in the admin. The only workspace is selected by itself.
  await page.getByRole("link", { name: "People" }).click()
  await expect(page.getByRole("combobox", { name: "Workspace" })).toContainText(
    "Bookshop"
  )
  await page.getByRole("link", { name: "Create" }).first().click()
  await page.getByLabel("Name").fill("Customer")
  await page.getByRole("button", { name: "Save" }).click()
  await expect(
    page.getByRole("cell", { name: "Customer", exact: true })
  ).toBeVisible()

  // Edit the person in the inspector of the workspace screen.
  await page.goto("/w/bookshop")
  await page
    .getByRole("navigation", { name: "Elements" })
    .getByRole("link", { name: "Customer" })
    .click()
  await expect(page).toHaveURL(/\/w\/bookshop\?element=.+/)
  const inspector = page.getByRole("complementary", { name: "Inspector" })
  await expect(inspector.getByLabel("Name")).toHaveValue("Customer")
  await inspector.getByLabel("Name").fill("Online Customer")
  await inspector
    .getByLabel("Description")
    .fill("Buys books in the online store")
  await inspector.getByRole("radio", { name: "External" }).click()
  await inspector.getByRole("button", { name: "Save" }).click()
  await expect(inspector.getByRole("status")).toHaveText("Saved")
  await expect(
    page
      .getByRole("navigation", { name: "Elements" })
      .getByRole("link", { name: /Online Customer/ })
  ).toContainText("ext")

  // The change is what the REST API now returns.
  const id = new URL(page.url()).searchParams.get("element")
  const response = await request.get(
    `/api/workspaces/bookshop/model/people/${id}`
  )
  expect(response.status()).toBe(200)
  expect(await response.json()).toMatchObject({
    id,
    workspace: "bookshop",
    kind: "person",
    name: "Online Customer",
    description: "Buys books in the online store",
    location: "external",
    version: 2,
  })
  const list = await (
    await request.get("/api/workspaces/bookshop/model/people")
  ).json()
  expect(list.total).toBe(1)
})
