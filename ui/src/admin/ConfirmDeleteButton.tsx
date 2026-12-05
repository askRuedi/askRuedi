import { Trash } from "lucide-react"
import {
  useDeleteWithConfirmController,
  useGetRecordRepresentation,
  useRecordContext,
  useResourceContext,
} from "ra-core"

import { Confirm } from "@/components/admin/confirm"
import { Button } from "@/components/ui/button"
import { WORKSPACES } from "./dataProvider"

const WHAT: Record<string, string> = {
  workspaces: "workspace",
  people: "person",
  "software-systems": "software system",
}

/**
 * Delete, after asking. The kit's own delete button deletes at once and offers an undo;
 * ruedi asks first and says what goes with the record.
 */
export function ConfirmDeleteButton({ size }: { size?: "default" | "sm" }) {
  const record = useRecordContext()
  const resource = useResourceContext() ?? ""
  const representation = useGetRecordRepresentation(resource)(record)
  const { open, isPending, handleDialogOpen, handleDialogClose, handleDelete } =
    useDeleteWithConfirmController({
      record,
      resource,
      redirect: "list",
      mutationMode: "pessimistic",
    })
  if (!record) return null
  const what = WHAT[resource] ?? "record"
  const name =
    typeof representation === "string" ? representation : String(record.id)

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={size}
        className="border-destructive! text-destructive! hover:bg-destructive/10!"
        onClick={handleDialogOpen}
        aria-label={`Delete ${name}`}
      >
        <Trash />
        Delete
      </Button>
      <Confirm
        isOpen={open}
        loading={isPending}
        title={`Delete ${what} "${name}"?`}
        content={
          resource === WORKSPACES
            ? "This also deletes the workspace's model: all of its people and software systems. It cannot be undone."
            : "It is removed from the workspace's model. This cannot be undone."
        }
        confirm="Delete"
        confirmColor="warning"
        ConfirmIcon={Trash}
        onConfirm={handleDelete}
        // The controller expects the click that closed the dialog; the kit's dialog does not pass one.
        onClose={() => handleDialogClose({ stopPropagation() {} } as never)}
      />
    </>
  )
}
