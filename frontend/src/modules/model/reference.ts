import type { TreeNode } from "./tree"

/** The line an agent needs to find a row's element, group or environment over MCP. */
export function referenceOf(
  node: Pick<TreeNode, "type" | "id" | "label" | "kind">,
  workspace: string
): string {
  const kind = node.type === "element" ? node.kind : node.type
  return `${kind} "${node.label}" id=${node.id} workspace=${workspace}`
}

/** Puts text on the clipboard; fails when there is none (an insecure page) or it refuses. */
export async function copyText(
  clipboard: Pick<Clipboard, "writeText"> | undefined,
  text: string
): Promise<void> {
  if (!clipboard) throw new Error("No clipboard on this page")
  await clipboard.writeText(text)
}
