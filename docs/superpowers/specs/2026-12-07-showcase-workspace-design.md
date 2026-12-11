# The showcase workspace

Status: design, 2026-12-07. The product owner asked for it as an extension of the Views
pull request and reviews it there.

## Summary

A new install of Ruedi starts with one workspace, **Acme Corp**: the software of a fictional
online retailer, modelled with everything Model can hold and drawn with one view of each
kind. It shows what the tool can do before a person has typed anything. It is an ordinary
workspace: it can be changed and deleted, and a deleted showcase does not come back.

## Why

An empty tool explains nothing. A person who starts Ruedi for the first time, or an agent
that connects to it, should see a real model and real diagrams at once. The product owner
asked for "a seed or showcase workspace that outlines the capabilities of the tool", for a
fictional company called Acme Corp, "automatically available in every new install".

## Goals

1. Every new install has the Acme Corp workspace without anyone doing anything.
2. It uses every kind of thing Model has: people, internal and external software systems,
   containers of several types, components, relationships with descriptions and technology,
   groups at all three levels, and a deployment environment with nodes, an infrastructure
   node and instances.
3. It has a view of each of the four kinds, and one of them shows the notice.
4. It is the same on SQLite, MySQL and PostgreSQL.
5. It can be switched off.

## Non-goals

- Bringing the showcase to installs that already exist, or back after it was deleted.
- A button or tool that creates it on demand.
- Several showcases, or a choice of content. (Changed later: see the addendum at the end.)
- Keeping the showcase up to date in installs that already have it.

## Anti-goals

- A second way to write the model or views. The showcase is created through the same
  services REST and MCP use, so every rule holds for it.
- SQL scripts that insert data.
- Content that contradicts C4, or that a person could not have made in the app.
- Changing what an existing install contains.
- Tests that depend on the showcase being there, or that break because it is.

## Design

### When it is created

At startup, after the schema is brought up to date, Ruedi creates the showcase if both hold:

- `ruedi.showcase.enabled` is true, and
- the database is new: before this start it had no schema history, so every migration ran
  just now.

Nothing else is looked at. A database that existed before, with or without workspaces, is
never touched. If creating the showcase fails, the failure is logged with its cause and
Ruedi starts all the same, without the workspace or with whatever part was made rolled
back; a broken showcase must not keep the application from starting.

`core` says whether the database is new. The showcase itself lives in its own package,
`com.askruedi.showcase`, beside `model` and `views`, because it needs both and `core` may
use neither. Nothing depends on it.

### Configuration

| Key | Environment variable | Default | Meaning |
| --- | --- | --- | --- |
| `ruedi.showcase.enabled` | `RUEDI_SHOWCASE_ENABLED` | `true` | whether a new install starts with the Acme Corp workspace |

The backend tests and the browser tests run with it off, because they expect an empty
install; the showcase has tests of its own.

### What it contains

The workspace is **Acme Corp**, key `acme`, with the description: "A showcase: the software
of a fictional online retailer, to explore what Ruedi's Model and Views can do. Change it
or delete it as you like."

Names below are exact. Every element has a short description in plain English; every
container and component has a technology.

**People**

| Name | External | Group |
| --- | --- | --- |
| Customer | yes | |
| Support Agent | no | Customer Care |
| Warehouse Worker | no | Logistics |

**Software systems**

| Name | External | Group | What it is |
| --- | --- | --- | --- |
| Online Shop | no | Sales | Where customers browse the catalogue and place orders |
| Warehouse System | no | Logistics | Tracks stock and directs picking and shipping |
| Support Desk | no | Customer Care | Tickets, returns and conversations with customers |
| Payment Provider | yes | | Takes card payments |
| Parcel Carrier | yes | | Delivers parcels and reports where they are |
| Email Service | yes | | Sends order confirmations and other mail |

Workspace groups: Sales, Logistics, Customer Care.

**Containers of Online Shop**

| Name | Type | Technology | Group |
| --- | --- | --- | --- |
| Web Shop | web app | React, TypeScript | Storefront |
| Mobile App | mobile app | Kotlin Multiplatform | Storefront |
| Shop API | API | Kotlin, Quarkus | Backend |
| Order Service | service | Kotlin, Quarkus | Backend |
| Recommendation Agent | AI agent | Python, LLM API | Backend |
| Order Database | database | PostgreSQL 16 | Data |
| Event Bus | message broker | Kafka | Data |

**Components of Order Service**

| Name | Technology | Group |
| --- | --- | --- |
| Checkout Controller | REST | |
| Order Repository | Exposed | |
| Payment Client | HTTP client | Adapters |
| Shipping Notifier | Kafka producer | Adapters |

**Containers of Warehouse System**

| Name | Type | Technology |
| --- | --- | --- |
| Warehouse API | API | Kotlin, Quarkus |
| Picking Worker | worker | Kotlin |
| Stock Database | database | PostgreSQL 16 |

**Relationships**

| Source → Target | Description | Technology |
| --- | --- | --- |
| Customer → Web Shop | Browses and orders | HTTPS |
| Customer → Mobile App | Browses and orders | HTTPS |
| Customer → Support Desk | Asks for help | |
| Web Shop → Shop API | Loads the catalogue and places orders | JSON/HTTPS |
| Mobile App → Shop API | Loads the catalogue and places orders | JSON/HTTPS |
| Shop API → Order Service | Hands over checkouts | gRPC |
| Shop API → Recommendation Agent | Asks for product suggestions | JSON/HTTPS |
| Checkout Controller → Order Repository | Stores the order | |
| Order Repository → Order Database | Reads and writes orders | JDBC |
| Checkout Controller → Payment Client | Charges the card | |
| Payment Client → Payment Provider | Takes the payment | JSON/HTTPS |
| Checkout Controller → Shipping Notifier | Announces a paid order | |
| Shipping Notifier → Event Bus | Publishes paid orders | Kafka |
| Order Service → Email Service | Sends order confirmations | SMTP |
| Picking Worker → Event Bus | Reads paid orders | Kafka |
| Picking Worker → Stock Database | Reserves stock | JDBC |
| Warehouse API → Stock Database | Reads stock levels | JDBC |
| Warehouse Worker → Warehouse System | Picks and packs orders | |
| Warehouse API → Parcel Carrier | Books shipments | JSON/HTTPS |
| Parcel Carrier → Warehouse API | Reports delivery status | Webhook |
| Support Agent → Support Desk | Handles tickets and returns | |
| Support Desk → Online Shop | Looks up orders | JSON/HTTPS |

**Deployment**

One environment, **Production**: "How Acme runs the Online Shop for its customers."

- Deployment node **Cloud Region** (AWS eu-central-1)
  - Infrastructure node **Load Balancer** (Application Load Balancer)
  - Deployment node **Kubernetes Cluster** (Amazon EKS, instances `3`)
    - an instance of Shop API
    - an instance of Order Service
  - Deployment node **Managed Database** (Amazon RDS)
    - an instance of Order Database
- Relationship: Load Balancer → the instance of Shop API, "Routes requests to", HTTPS

**Views**

| Name | Kind | Scope |
| --- | --- | --- |
| Acme landscape | system landscape | |
| Online Shop: context | system context | Online Shop |
| Online Shop: containers | container diagram | Online Shop |
| Order Service: components | component diagram | Order Service |

Each is made as a person would make it: by smart add, arranged by the server. Each has a
one-sentence description saying what it shows.

After the container diagram is made, one more container is added to Online Shop:
**Audit Log** (database, PostgreSQL 16, in the group Data), with the relationship Order
Service → Audit Log, "Records every change to an order", JDBC. The container diagram then
shows the notice "1 container fits this view and is not on it: Audit Log", which is what
the notice is for.

### Documents

The README says that a new install starts with the showcase and lists the setting.
`CLAUDE.md` names the package and the rule that the showcase is created through the
services.

### Testing

- **The content:** a test creates the showcase and checks it through REST: the counts per
  kind, every name above, the groups and their members, the deployment, the four views with
  what is on them, and the pending notice on the container diagram. It runs on all three
  databases.
- **The trigger:** a pure decision (enabled, new database) with a test for each of its four
  cases; and one test that starts the application on a new SQLite file with the setting on
  and finds the workspace through REST.
- **Off by default in tests:** the existing backend tests and browser tests keep passing
  with the showcase off.
- **Idempotence:** creating the showcase when a workspace with the key `acme` already
  exists fails without changing anything.

## Calls made for you to check

Claude decided these.

1. **New install means a new database,** not "no workspaces". A person who deleted
   everything keeps an empty install.
2. **A setting switches it off,** on by default.
3. **A failure to create it does not stop Ruedi from starting.**
4. **Acme Corp is an online retailer,** with three systems of its own and three external
   ones. All names are invented.
5. **One view shows a pending notice** on purpose.
6. **It lives in a package of its own,** `com.askruedi.showcase`.
7. **Existing installs do not get it,** and there is no way to ask for it later.

## Left to the builder

- How `core` learns and exposes that the database is new.
- How the showcase runs after the database is ready, and in which order with other startup
  work.
- The descriptions of elements and views, in plain English, one sentence each.
- How the content is written down in code, provided it reads as the tables above.
- Whether the whole showcase is one transaction or several, provided a failure leaves no
  half-made workspace.

## Addendum, 2026-12-11: a second showcase, askRuedi

Status: draft, asked for by the product owner.

- A second showcase, **askRuedi** (key `askruedi`), models Ruedi itself: the Solution
  Architect, Software Engineer and Product Owner; the AI Assistant and Coding Agent as
  external software systems, since a C4 person is a human; a Wiki that reads Ruedi over
  REST; the containers Ruedi Server, Database and File Storage; the components of the
  Ruedi Server; and a production deployment. It has a context, a container and a
  component view, and no landscape, which would repeat the context view.
- `ruedi.showcase.workspaces` (default `askruedi,acme`) names the showcases a new install
  starts with, in order: both, unless it is set otherwise. A key that names no showcase is logged and skipped.
- Both showcases are written down the same way (`Showcase`), and the seeder makes either.
- A showcase view may place its cards and pin the sides its lines attach to. The router
  does not steer round cards, so askRuedi's views say where everything goes; Acme's views
  are still arranged automatically.

