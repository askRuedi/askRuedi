import { useState } from "react"
import { Link } from "react-router-dom"
import {
  BoxIcon,
  ExternalLinkIcon,
  LayersIcon,
  Link2Icon,
  MergeIcon,
} from "lucide-react"

import type { Technology } from "@/api/types"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DetailSections } from "@/shell/DetailSections"
import { useHrefOf } from "@/shell/ModulesContext"
import {
  CATEGORIES,
  DETAIL_TABS,
  detailHref,
  labelIn,
  technologiesHref,
  type DetailTab,
} from "./catalogue"
import { MergeDialog } from "./MergeDialog"
import { byId, Count, RowLink, useUsageData } from "./parts"
import { StateChip } from "./TechnologyChip"
import { TechnologyIcon } from "./TechnologyIcon"
import {
  kindLabel,
  ownersOf,
  positionIn,
  relatedTo,
  systemsOf,
  type Owner,
} from "./usage"

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/**
 * A technology's own page, reached from the catalogue: what it is, who has it directly,
 * and what is assigned beside it. Its fields are changed in the pane at the side.
 */
export function TechnologyDetail({
  workspace,
  technology,
  tab,
}: {
  workspace: string
  technology: Technology
  tab: DetailTab
}) {
  const { data, waiting } = useUsageData(workspace)
  const hrefOf = useHrefOf(workspace)
  const [merging, setMerging] = useState(false)
  const id = technology.id

  const body = () => {
    if (!data) return waiting
    const { elements, relationships } = ownersOf(data.owners, id)
    const systems = systemsOf(data.owners, id)
    const ownerLink = (owner: Owner) => {
      const href = hrefOf(owner.type, owner.id)
      return href ? (
        <Link
          to={href}
          aria-label={`Open ${owner.name} in the model`}
          className="inline-flex rounded-sm p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ExternalLinkIcon className="size-4" />
        </Link>
      ) : null
    }
    if (tab === "usage") {
      return (
        <div className="grid gap-4">
          <Card role="region" aria-label="Element assignments">
            <CardHeader>
              <CardTitle>
                <h2>Element assignments</h2>
              </CardTitle>
              <CardDescription>
                Elements that have it directly. A system does not have what its
                containers have.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {elements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No direct element assignments.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Owner</TableHead>
                      <TableHead>Kind</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead>Views</TableHead>
                      <TableHead className="sr-only">Open</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {elements.map((owner) => (
                      <TableRow key={owner.id}>
                        <TableCell className="whitespace-normal">
                          <span className="block font-medium">
                            {owner.name}
                          </span>
                          {owner.path ? (
                            <span className="block text-xs text-muted-foreground">
                              {owner.path}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>{kindLabel(owner.kind)}</TableCell>
                        <TableCell className="tabular-nums">
                          {positionIn(owner, id)} of {owner.technologies.length}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {/* What the Views module knows of the element: the views that show it. None is made here. */}
                          <Accordion className="max-w-64">
                            <AccordionItem value="views">
                              <AccordionTrigger>Show</AccordionTrigger>
                              <AccordionContent>
                                <DetailSections
                                  workspace={workspace}
                                  subject="element"
                                  subjectId={owner.id}
                                />
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </TableCell>
                        <TableCell>{ownerLink(owner)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <Card role="region" aria-label="Relationship assignments">
            <CardHeader>
              <CardTitle>
                <h2>Relationship assignments</h2>
              </CardTitle>
              <CardDescription>
                Relationships that have it themselves. Nothing is taken from
                what their ends have.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {relationships.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No direct relationship assignments.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Source → target</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead className="sr-only">Open</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {relationships.map((owner) => (
                      <TableRow key={owner.id}>
                        <TableCell className="font-medium whitespace-normal">
                          {owner.name}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {owner.path ?? "—"}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {positionIn(owner, id)} of {owner.technologies.length}
                        </TableCell>
                        <TableCell>{ownerLink(owner)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )
    }
    if (tab === "related") {
      const known = byId(data.technologies)
      const related = relatedTo(data.owners, id)
      return (
        <Card role="region" aria-label="Co-assigned technologies">
          <CardHeader>
            <CardTitle>
              <h2>Co-assigned technologies</h2>
            </CardTitle>
            <CardDescription>{`Elements and relationships that have ${technology.name} and the other technology, each once. Assigned side by side; not a dependency.`}</CardDescription>
          </CardHeader>
          <CardContent>
            {related.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing that has {technology.name} has another technology as
                well.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Technology</TableHead>
                    <TableHead>Shared owners</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {related.map(({ id: other, shared }) => {
                    const t = known.get(other)
                    return t ? (
                      <TableRow key={other}>
                        <TableCell>
                          <Link
                            to={detailHref(workspace, other, "related")}
                            className="flex items-center gap-2.5 rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <TechnologyIcon technology={t} />
                            {t.name}
                          </Link>
                        </TableCell>
                        <TableCell className="tabular-nums">{shared}</TableCell>
                      </TableRow>
                    ) : null
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )
    }
    return (
      <div className="grid gap-4">
        <dl className="grid grid-cols-3 gap-3">
          <Count label="Elements" value={elements.length} icon={BoxIcon} />
          <Count
            label="Relationships"
            value={relationships.length}
            icon={Link2Icon}
          />
          <Count label="Systems" value={systems.length} icon={LayersIcon} />
        </dl>
        <Card role="region" aria-label="Associated systems">
          <CardHeader>
            <CardTitle>
              <h2>Associated systems</h2>
            </CardTitle>
            <CardDescription>
              Software systems that are or hold an element with it, or an end of
              a relationship with it. External systems count; a relationship
              between two systems counts in both.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {systems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No software system has it.
              </p>
            ) : (
              <ul className="divide-y">
                {systems.map(({ system, elements: e, relationships: r }) => (
                  <li key={system.id}>
                    <RowLink
                      to={hrefOf("element", system.id)}
                      icon={LayersIcon}
                      title={system.name}
                      hint={`Software system · ${plural(e, "direct element assignment")}, ${plural(r, "relationship assignment")}`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card role="region" aria-label="Direct element assignments">
          <CardHeader>
            <CardTitle>
              <h2>Direct element assignments</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {elements.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No element has it.{" "}
                {relationships.length > 0
                  ? "The Usage tab lists the relationships that do."
                  : "It may be planned."}
              </p>
            ) : (
              <ul className="divide-y">
                {elements.map((owner) => (
                  <li key={owner.id}>
                    <RowLink
                      to={hrefOf(owner.type, owner.id)}
                      icon={BoxIcon}
                      title={owner.name}
                      hint={[owner.path, kindLabel(owner.kind)]
                        .filter(Boolean)
                        .join(" · ")}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto px-6 pt-4 pb-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>Technologies</BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbLink
              render={
                <Link to={technologiesHref(workspace, { page: "catalogue" })} />
              }
            >
              Catalogue
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbPage>{technology.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <header className="mt-4 flex flex-wrap items-start gap-4">
        <TechnologyIcon
          technology={technology}
          className="size-14 rounded-lg text-xl [&>svg]:size-7"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {technology.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {labelIn(CATEGORIES, technology.category) ?? "No category"}
            <StateChip value={technology.lifecycle} />
            <StateChip value={technology.radar} />
          </p>
        </div>
        <Button variant="outline" onClick={() => setMerging(true)}>
          <MergeIcon />
          Merge…
        </Button>
      </header>
      {technology.description ? (
        <p className="mt-4 max-w-prose text-sm">{technology.description}</p>
      ) : null}
      {/* The tab is in the address: a tab is a link to it. */}
      <Tabs value={tab} className="mt-5">
        <div className="border-b">
          <TabsList variant="line" aria-label={`About ${technology.name}`}>
            {DETAIL_TABS.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                nativeButton={false}
                render={<Link to={detailHref(workspace, id, t.value)} />}
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value={tab} className="pt-2">
          {body()}
        </TabsContent>
      </Tabs>
      {merging ? (
        <MergeDialog
          workspace={workspace}
          target={technology}
          onClose={() => setMerging(false)}
        />
      ) : null}
    </div>
  )
}
