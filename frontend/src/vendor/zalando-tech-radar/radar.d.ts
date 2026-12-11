/** One blip. `quadrant`: 0 bottom right, 1 bottom left, 2 top left, 3 top right. `ring`: 0 is the innermost. */
export type RadarEntry = {
  label: string
  quadrant: number
  ring: number
  /** 0 draws a circle; the radar's other shapes say that an entry moved, which Ruedi does not record. */
  moved: number
  active: boolean
  link?: string
}

export type RadarConfig = {
  /** The id of the svg element to draw into. */
  svg: string
  title?: string
  date?: string
  repo_url?: string
  width?: number
  height?: number
  scale?: number
  colors?: { background: string; grid: string; inactive: string }
  font_family?: string
  quadrants: { name: string }[]
  rings: { name: string; color: string }[]
  print_layout?: boolean
  links_in_new_tabs?: boolean
  legend_offset?: { x: number; y: number }[]
  legend_column_width?: number
  legend_line_height?: number
  title_offset?: { x: number; y: number }
  footer_offset?: { x: number; y: number }
  /** The radar adds to these: where each lies, and its number as `id`. */
  entries: (RadarEntry & { id?: string })[]
}

export function radar_visualization(config: RadarConfig): void
