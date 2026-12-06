import { useId, type ReactNode } from "react"
import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react"

import { isApiError } from "@/api/client"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

/** What a failed save means for a form: messages per field, a general message, or a stale record. */
export type FormProblem<T> = {
  fields: Record<string, string>
  general?: string
  /** Set when the record was changed elsewhere; holds the record as it is now, if the API sent it. */
  stale?: { current?: T }
}

/**
 * Sorts an error from the API into the places a form can show it. Messages about fields
 * the form does not have are not dropped; they join the general message.
 */
export function problemOf<T>(
  error: unknown,
  formFields: string[]
): FormProblem<T> {
  if (!isApiError(error)) {
    return { fields: {}, general: "Something went wrong. Please try again." }
  }
  if (error.code === "stale_version") {
    return { fields: {}, stale: { current: error.current<T>() } }
  }
  const fields: Record<string, string> = {}
  const other: string[] = []
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    if (formFields.includes(field)) fields[field] = message
    else other.push(message)
  }
  if (Object.keys(fields).length === 0 && other.length === 0) {
    return { fields, general: error.message }
  }
  return { fields, general: other.length ? other.join(" ") : undefined }
}

/** A label, a control and, when the API complained about this field, its message. */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: ReactNode
  children: (props: {
    id: string
    "aria-labelledby": string
    "aria-invalid": boolean
    "aria-describedby": string | undefined
  }) => ReactNode
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="grid gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {label}
      </Label>
      {children({
        id,
        "aria-labelledby": `${id}-label`,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

export function GeneralError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon />
      <AlertTitle>Not saved</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

/** Shown when a save was refused because someone else changed the record first. */
export function StaleNotice({
  what,
  onReload,
}: {
  what: string
  onReload: () => void
}) {
  return (
    <Alert>
      <TriangleAlertIcon />
      <AlertTitle>Changed elsewhere</AlertTitle>
      <AlertDescription>
        This {what} was changed elsewhere after you opened it, so your changes
        were not saved. Reload to get the current version, then make your
        changes again.
      </AlertDescription>
      <div className="col-start-2 mt-2">
        <Button type="button" size="sm" variant="outline" onClick={onReload}>
          <RefreshCwIcon />
          Reload
        </Button>
      </div>
    </Alert>
  )
}
