import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { TableHead } from "@/components/ui/table"

/** A column to order by, and which way. */
export type Sort<K extends string = string> = { key: K; descending: boolean }

/** The head of a column a table can be ordered by: ascending, descending, then the model's own order again. */
export function SortableHead<K extends string>({
  column,
  label,
  sort,
  onSort,
}: {
  column: K
  label: string
  sort: Sort<K> | null
  onSort: (sort: Sort<K> | null) => void
}) {
  const active = sort?.key === column
  const Icon = !active
    ? ChevronsUpDownIcon
    : sort.descending
      ? ArrowDownIcon
      : ArrowUpIcon
  return (
    <TableHead
      aria-sort={
        active ? (sort.descending ? "descending" : "ascending") : undefined
      }
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={() =>
          onSort(
            !active
              ? { key: column, descending: false }
              : sort.descending
                ? null
                : { key: column, descending: true }
          )
        }
        className="-ml-2.5"
      >
        {label}
        <Icon data-icon="inline-end" className="text-muted-foreground" />
      </Button>
    </TableHead>
  )
}
