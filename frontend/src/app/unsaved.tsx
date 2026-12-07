import { useEffect } from "react"
import { useBlocker } from "react-router-dom"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

/** The forms on screen that hold changes nobody saved. */
const unsaved = new Set<object>()

/** A form says whether it holds unsaved changes; while it does, leaving it asks first. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const token = {}
    unsaved.add(token)
    return () => {
      unsaved.delete(token)
    }
  }, [dirty])
}

export function hasUnsaved(): boolean {
  return unsaved.size > 0
}

/**
 * Nothing on screen is worth keeping any more: what was typed has been saved, or the thing
 * it was typed for is gone. Call it before leaving a form for that reason.
 */
export function discardUnsaved() {
  unsaved.clear()
}

/**
 * Holds back every change of address while a form has unsaved changes, and asks. Mounted
 * once, at the root; it needs a data router.
 */
export function UnsavedGuard() {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsaved() &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  )
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault()
    }
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [])
  return (
    <AlertDialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => !open && blocker.reset?.()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            What you changed in the details has not been saved. Leaving now
            loses it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button variant="destructive" onClick={() => blocker.proceed?.()}>
            Discard changes
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Wraps what a form does once its work is saved or its thing is deleted, which usually leaves
 * the form: by then nothing typed is worth asking about.
 */
export function leaving<A extends unknown[]>(
  then: (...args: A) => void
): (...args: A) => void {
  return (...args) => {
    discardUnsaved()
    then(...args)
  }
}
