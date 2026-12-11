import { useNavigate, useSearchParams } from "react-router-dom"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Copyable, mcpUrl, McpStatus } from "./mcp"
import { useInfo } from "./queries"

/** The search parameter that opens the dialog, so it can be linked to and Back closes it. */
export const MCP_PARAM = "mcp"

/** Opens and closes the MCP dialog over whatever screen is showing. */
export function useMcpDialog() {
  return useParamDialog(MCP_PARAM)
}

/** A dialog that is open while the address has the given search parameter. */
export function useParamDialog(param: string) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const open = params.has(param)
  const setOpen = (next: boolean) => {
    if (next === open) return
    const rest = new URLSearchParams(params)
    rest.delete(param)
    // A bare "?mcp" reads better in the address bar than "?mcp=".
    const search = next
      ? `?${[rest.toString(), param].filter(Boolean).join("&")}`
      : rest.toString()
    // Opening adds a history entry, so Back closes the dialog; closing does not add one.
    navigate({ search }, { replace: !next })
  }
  return [open, setOpen] as const
}

/** How to connect an AI agent to this server. Rendered once, by the top bar. */
export function McpDialog() {
  const [open, setOpen] = useMcpDialog()
  const info = useInfo()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            MCP server
            {info.data ? <McpStatus info={info.data} /> : null}
          </DialogTitle>
          <DialogDescription>
            Ruedi's MCP server gives AI agents the same access to workspaces and
            models that this app has.
          </DialogDescription>
        </DialogHeader>

        {info.isPending ? (
          <Skeleton className="h-40" />
        ) : info.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              The server's status could not be loaded. {info.error.message}
            </AlertDescription>
          </Alert>
        ) : !info.data.mcp.enabled ? (
          <p className="text-sm text-muted-foreground">
            The MCP server is off. Set RUEDI_MCP_ENABLED=true (or
            ruedi.mcp.enabled in ruedi.yml) and restart ruedi to switch it on.
          </p>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <section className="grid grid-cols-[minmax(0,1fr)] gap-2">
              <h3 className="text-sm font-medium">Address</h3>
              <p className="text-sm text-muted-foreground">
                Clients connect over streamable HTTP. Ruedi has no sign-in yet,
                so anyone who can reach this address can use it.
              </p>
              <Copyable text={mcpUrl(info.data)} label="MCP address" />
            </section>
            <Separator />
            <section className="grid grid-cols-[minmax(0,1fr)] gap-2">
              <h3 className="text-sm font-medium">Claude Code</h3>
              <p className="text-sm text-muted-foreground">
                Run this in a terminal, then start Claude Code.
              </p>
              <Copyable
                text={`claude mcp add --transport http ruedi ${mcpUrl(info.data)}`}
                label="Claude Code command"
              />
            </section>
            <section className="grid grid-cols-[minmax(0,1fr)] gap-2">
              <h3 className="text-sm font-medium">Other clients</h3>
              <p className="text-sm text-muted-foreground">
                Most clients take a JSON entry like this one in their MCP
                configuration.
              </p>
              <Copyable
                text={JSON.stringify(
                  {
                    mcpServers: {
                      ruedi: { type: "http", url: mcpUrl(info.data) },
                    },
                  },
                  null,
                  2
                )}
                label="MCP configuration"
              />
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
