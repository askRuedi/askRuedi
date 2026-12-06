import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Page } from "./AppShell"
import { Copyable, mcpUrl, McpStatus } from "./mcp"
import { useInfo } from "./queries"

export function McpSettingsPage() {
  const info = useInfo()
  return (
    <Page>
      <div className="mx-auto grid max-w-2xl gap-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">MCP</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ruedi's MCP server gives AI agents the same access to workspaces and
            models that this app has.
          </p>
        </div>

        {info.isPending ? (
          <Skeleton className="h-40" />
        ) : info.isError ? (
          <p role="alert" className="text-sm text-destructive">
            The server's status could not be loaded. {info.error.message}
          </p>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  Status
                  <McpStatus info={info.data} />
                </CardTitle>
                <CardDescription>
                  {info.data.mcp.enabled
                    ? "The MCP server is on. Clients connect over streamable HTTP at this address."
                    : "The MCP server is off. Set RUEDI_MCP_ENABLED=true (or ruedi.mcp.enabled in ruedi.yml) and restart ruedi to switch it on."}
                </CardDescription>
              </CardHeader>
              {info.data.mcp.enabled ? (
                <CardContent>
                  <Copyable text={mcpUrl(info.data)} label="MCP address" />
                </CardContent>
              ) : null}
            </Card>

            {info.data.mcp.enabled ? (
              <Card>
                <CardHeader>
                  <CardTitle>Connect a client</CardTitle>
                  <CardDescription>
                    ruedi has no sign-in yet, so anyone who can reach this
                    address can use it.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-5">
                  <div className="grid gap-2">
                    <h3 className="text-sm font-medium">Claude Code</h3>
                    <p className="text-sm text-muted-foreground">
                      Run this in a terminal, then start Claude Code.
                    </p>
                    <Copyable
                      text={`claude mcp add --transport http ruedi ${mcpUrl(info.data)}`}
                      label="Claude Code command"
                    />
                  </div>
                  <div className="grid gap-2">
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
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </Page>
  )
}
