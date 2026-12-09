import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react"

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
      <button
        type="button"
        onClick={() =>
          onSort(
            !active
              ? { key: column, descending: false }
              : sort.descending
                ? null
                : { key: column, descending: true }
          )
        }
        className="flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {label}
        <Icon className="size-3 text-muted-foreground" />
      </button>
    </TableHead>
  )
}
