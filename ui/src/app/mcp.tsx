import { useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import type { Info } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

/** The address clients connect to: this page's origin plus the path the server reports. */
export function mcpUrl(info: Info): string {
  return `${window.location.origin}${info.mcp.path}`
}

export function McpStatus({ info }: { info: Info }) {
  return info.mcp.enabled ? (
    <Badge variant="secondary">
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
      On
    </Badge>
  ) : (
    <Badge variant="outline">Off</Badge>
  )
}

/** A line of text to copy, with a button that does it. */
export function Copyable({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // No clipboard access (an insecure origin, for example): the text stays selectable.
    }
  }
  return (
    <div className="flex items-start gap-2 rounded-md border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <pre className="min-w-0 flex-1 overflow-x-auto py-1.5 font-mono text-xs leading-5 whitespace-pre">
        {text}
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={copied ? "Copied" : `Copy ${label}`}
        onClick={copy}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  )
}
