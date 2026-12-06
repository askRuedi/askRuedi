import { sectionsFor } from "./module"
import { useModules } from "./ModulesContext"

/**
 * What the other modules know about one thing, shown below its own fields: an element's
 * views, decisions and technology once those modules exist. Each section belongs to the
 * module that owns that data. With no contributing module this renders nothing.
 */
export function DetailSections({
  workspace,
  subject,
  subjectId,
}: {
  workspace: string
  subject: string
  subjectId: string
}) {
  const sections = sectionsFor(useModules(), subject)
  if (sections.length === 0) return null
  return (
    <div className="grid gap-4 border-t pt-4">
      {sections.map(({ module, section }) => (
        <section
          key={`${module.id}:${section.title}`}
          aria-label={section.title}
        >
          <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {section.title}
          </h3>
          <section.Section workspace={workspace} subjectId={subjectId} />
        </section>
      ))}
    </div>
  )
}
