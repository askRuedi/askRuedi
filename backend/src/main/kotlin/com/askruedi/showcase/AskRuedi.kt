package com.askruedi.showcase

import com.askruedi.model.domain.ContainerType.API
import com.askruedi.model.domain.ContainerType.DATABASE
import com.askruedi.model.domain.ContainerType.OBJECT_STORE
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.Lifecycle.ACTIVE
import com.askruedi.technology.domain.Radar.ADOPT
import com.askruedi.technology.domain.Radar.ASSESS
import com.askruedi.technology.domain.Radar.TRIAL
import com.askruedi.views.domain.Side.BOTTOM
import com.askruedi.views.domain.Side.LEFT
import com.askruedi.views.domain.Side.RIGHT
import com.askruedi.views.domain.Side.TOP
import com.askruedi.views.domain.ViewKind.COMPONENT
import com.askruedi.views.domain.ViewKind.CONTAINER
import com.askruedi.views.domain.ViewKind.SYSTEM_CONTEXT

/**
 * A second showcase: askRuedi modelling itself, with the people who use it, directly and through their AI agents,
 * which are external software systems.
 * Every technology text names an entry of its catalogue, as in [AcmeCorp].
 * Draft: not in the design yet, and not made by default (see `ruedi.showcase.workspaces`).
 */
internal object AskRuedi : Showcase {

    override val key = "askruedi"
    override val name = "askRuedi"
    override val description = "A showcase: Ruedi modelling itself, with the people and the AI agents that use it. " +
        "Change it or delete it as you like."

    override val groups = listOf("Human users", "Agentic users")

    override val people = listOf(
        //     Name                  External  Group          Description
        Person("Solution Architect", false,    "Human users",   "Documents the architecture, in Ruedi itself and with an AI assistant"),
        Person("Software Engineer",  false,    "Human users",   "Looks up how things fit together, in Ruedi and through a coding agent"),
        Person("Product Owner",      false,    "Human users",   "Reads the architecture in the wiki, without working in Ruedi"),
    )

    override val softwareSystems = listOf(
        //             Name                 External  Group            What it is
        SoftwareSystem("askRuedi",          false,    null,            "Creates, manages and draws C4 models, for people in the browser and for agents over MCP"),
        SoftwareSystem("AI Assistant",      true,     "Agentic users", "A chat assistant the architect documents the architecture with, such as Claude"),
        SoftwareSystem("Coding Agent",      true,     "Agentic users", "An AI agent in the engineer's editor or terminal, such as Claude Code"),
        SoftwareSystem("Wiki",              true,     null,            "The team's documentation, which shows the architecture from Ruedi"),
        SoftwareSystem("Source Repository", true,     null,            "Holds the code the model describes, such as GitHub"),
    )

    /** What Ruedi is built and run with, as its build files and Dockerfile say. */
    override val starters = listOf(
        "kotlin", "quarkus", "typescript", "react", "sqlite", "mysql", "postgresql", "docker", "linux", "nginx", "git",
        "rest", "https",
    )

    override val technologies = listOf(
        //         Name                     Category                       Icon                          Description
        Technology("Quarkus MCP Server",    Category.FRAMEWORK_LIBRARY,    null,                         "Quarkiverse extension for MCP servers over HTTP"),
        Technology("Exposed",               Category.FRAMEWORK_LIBRARY,    null,                         "Kotlin SQL library"),
        Technology("Flyway",                Category.FRAMEWORK_LIBRARY,    null,                         "Database migrations"),
        Technology("HikariCP",              Category.FRAMEWORK_LIBRARY,    null,                         "JDBC connection pool"),
        Technology("SmallRye Health",       Category.FRAMEWORK_LIBRARY,    null,                         "Health endpoints for Quarkus: liveness and readiness"),
        Technology("Eclipse Layout Kernel", Category.FRAMEWORK_LIBRARY,    "devicon:eclipse",            "Automatic layout of node-link diagrams"),
        Technology("Eclipse Temurin",       Category.PLATFORM_RUNTIME,     null,                         "OpenJDK build; the Docker image's Java 25 runtime"),
        Technology("Amazon S3",             Category.DATA_STORAGE,         "devicon:amazonwebservices",  "AWS's object storage"),
        Technology("Local File System",     Category.DATA_STORAGE,         null,                         "A directory on the server's own disk or a mounted volume"),
        Technology("MCP",                   Category.PROTOCOL_INTEGRATION, "bot",                        "Model Context Protocol: how agents call tools"),
        Technology("HTTP",                  Category.PROTOCOL_INTEGRATION, "network",                    "Plain HTTP, behind the proxy that ends TLS"),
        Technology("JDBC",                  Category.PROTOCOL_INTEGRATION, "database",                   "Java's database connectivity API"),
    )

    /** A first opinion, to fill the radar; the team's own to change. */
    override val opinions = listOf(
        //      Technology               Lifecycle  Radar   Why, where it is not simply in use and liked
        Opinion("Kotlin",                ACTIVE,    ADOPT),
        Opinion("Quarkus",               ACTIVE,    ADOPT),
        Opinion("TypeScript",            ACTIVE,    ADOPT),
        Opinion("React",                 ACTIVE,    ADOPT),
        Opinion("SQLite",                ACTIVE,    ADOPT),
        Opinion("PostgreSQL",            ACTIVE,    ADOPT),
        Opinion("MySQL",                 ACTIVE,    ADOPT),
        Opinion("Exposed",               ACTIVE,    ADOPT),
        Opinion("Flyway",                ACTIVE,    ADOPT),
        Opinion("Docker",                ACTIVE,    ADOPT),
        Opinion("Amazon S3",             ACTIVE,    ADOPT),
        Opinion("MCP",                   ACTIVE,    TRIAL,  "Agents are first-class users; the protocol still changes quickly"),
        Opinion("Quarkus MCP Server",    ACTIVE,    TRIAL,  "Ruedi runs an alpha release of it"),
        Opinion("Eclipse Layout Kernel", ACTIVE,    ASSESS, "Lays out every view; arrangements are not always as tidy as by hand"),
    )

    /** One server that also delivers the web app, and the two stores it keeps its data in. */
    private val askRuedi = Containers(
        of = "askRuedi",
        groups = emptyList(),
        containers = listOf(
            //        Name            Type          Technology                           Group  Description
            Container("Ruedi Server", API,          "Kotlin, Quarkus, TypeScript, React", null, "Delivers the web UI, REST under /api and MCP under /mcp; holds every rule"),
            Container("Database",     DATABASE,     "SQLite, MySQL, PostgreSQL",          null, "Holds the workspaces, their models, views and technology catalogues"),
            Container("File Storage", OBJECT_STORE, "Local File System, Amazon S3",       null, "Keeps uploaded files, such as technology icons"),
        ),
    )

    private val ruediServer = Components(
        of = "Ruedi Server",
        groups = emptyList(),
        components = listOf(
            //        Name                  Technology                    Group  Description
            Component("Web UI",             "TypeScript, React",          null,  "The pages in the browser: model, views and technologies"),
            Component("REST API",           "Quarkus, REST",              null,  "The front door for the web UI and other systems"),
            Component("MCP Server",         "Quarkus MCP Server",         null,  "The front door for agents: the same as the REST API, as tools"),
            Component("Health API",         "Quarkus, SmallRye Health",   null,  "Tells monitoring whether Ruedi is up and its database answers"),
            Component("Workspace Service",  "Kotlin",                     null,  "Creates, renames and deletes workspaces, the topmost objects"),
            Component("Model Services",     "Kotlin",                     null,  "Elements, relationships, groups and deployment, their rules and the model's health advice"),
            Component("View Service",       "Kotlin, Eclipse Layout Kernel", null, "Saves and arranges C4 diagrams"),
            Component("Technology Service", "Kotlin",                     null,  "The technology catalogue: lifecycle, radar and merging"),
            Component("Database Connection", "Exposed, Flyway, HikariCP", null,  "Ruedi's own connection pool; migrates the schema"),
            Component("File Storage Access", "Kotlin",                    null,  "Reads and writes files on the configured storage"),
        ),
    )

    override val parts = listOf(askRuedi, ruediServer)

    override val relationships = listOf(
        //           Source                 Target                  Description                                   Technology
        Relationship("Solution Architect",  "Ruedi Server",         "Documents the architecture",                 "HTTPS"),
        Relationship("Solution Architect",  "AI Assistant",         "Documents the architecture with",            null),
        Relationship("AI Assistant",        "Ruedi Server",         "Writes the model and views",                 "MCP, HTTPS"),
        Relationship("Software Engineer",   "Ruedi Server",         "Looks up the architecture",                  "HTTPS"),
        Relationship("Software Engineer",   "Coding Agent",         "Asks about the architecture",                null),
        Relationship("Coding Agent",        "Ruedi Server",         "Gets the model and views",                   "MCP, HTTPS"),
        Relationship("Coding Agent",        "Source Repository",    "Reads and changes the code",                 "Git"),
        Relationship("Wiki",                "Ruedi Server",         "Pulls the model and views to show them",     "REST"),
        Relationship("Product Owner",       "Wiki",                 "Reads the architecture",                     "HTTPS"),
        Relationship("Web UI",              "REST API",             "Reads and changes everything through",       "REST"),
        Relationship("REST API",            "Workspace Service",    "Calls",                                      null),
        Relationship("REST API",            "Model Services",       "Calls",                                      null),
        Relationship("REST API",            "View Service",         "Calls",                                      null),
        Relationship("REST API",            "Technology Service",   "Calls",                                      null),
        Relationship("MCP Server",          "Workspace Service",    "Calls",                                      null),
        Relationship("MCP Server",          "Model Services",       "Calls",                                      null),
        Relationship("MCP Server",          "View Service",         "Calls",                                      null),
        Relationship("MCP Server",          "Technology Service",   "Calls",                                      null),
        Relationship("View Service",        "Model Services",       "Changes the model only through",             null),
        Relationship("Workspace Service",   "Database Connection",  "Stores workspaces",                          null),
        Relationship("Model Services",      "Database Connection",  "Stores the model",                           null),
        Relationship("View Service",        "Database Connection",  "Stores views",                               null),
        Relationship("Technology Service",  "Database Connection",  "Stores the catalogue",                       null),
        Relationship("Technology Service",  "File Storage Access",  "Keeps uploaded icons",                       null),
        Relationship("Health API",          "Database Connection",  "Checks that the database answers",           null),
        Relationship("Database Connection", "Database",             "Reads and writes",                           "JDBC"),
        Relationship("File Storage Access", "File Storage",         "Reads and writes files",                     null),
    )

    private val production = Environment(
        name = "Production",
        description = "Ruedi on a server of the team's own, with a managed database and S3.",
        nodes = listOf(
            DeploymentNode(
                "Server", "Linux, Docker", instances = null,
                description = "A machine of the team's own, or a virtual one in a cloud",
                infrastructure = listOf(
                    InfrastructureNode("Reverse Proxy", "Nginx", "Ends TLS and passes requests on to Ruedi"),
                ),
                nodes = listOf(
                    DeploymentNode(
                        "Ruedi Container", "Docker, Eclipse Temurin", instances = null,
                        description = "The askruedi image",
                        containerInstances = listOf("Ruedi Server"),
                    ),
                ),
            ),
            DeploymentNode(
                "Managed Database", "PostgreSQL", instances = null,
                description = "A PostgreSQL server run by the cloud provider",
                containerInstances = listOf("Database"),
            ),
            DeploymentNode(
                "Object Storage", "Amazon S3", instances = null,
                description = "An S3 bucket for uploaded files",
                containerInstances = listOf("File Storage"),
            ),
        ),
        relationships = listOf(
            Relationship("Reverse Proxy", "Ruedi Server", "Passes requests on to", "HTTP"),
        ),
    )

    override val environments = listOf(production)

    /**
     * The context and container views put every person in the top row, the product owner above the wiki and the
     * wiki above the server. The router does not steer round cards, so the lines are told where to go: each person's
     * line to their agent runs down the outside, and their line to the server passes under the wiki into its top.
     * On the context view the server is drawn as askRuedi.
     */
    private val peopleSides = listOf(
        Sides("Solution Architect", "AI Assistant", LEFT, LEFT),
        Sides("Software Engineer", "Coding Agent", RIGHT, RIGHT),
        Sides("Solution Architect", "Ruedi Server", BOTTOM, TOP),
        Sides("Software Engineer", "Ruedi Server", BOTTOM, TOP),
    )

    override val views = listOf(
        View(
            "askRuedi: context", SYSTEM_CONTEXT, "askRuedi",
            "The architect and the engineer, in Ruedi and through their AI agents, and the wiki that shows the architecture.",
            layout = mapOf(
                "Solution Architect" to (0 to 0),     "Product Owner" to (460 to 0),    "Software Engineer" to (920 to 0),
                "Wiki" to (460 to 260),
                "AI Assistant" to (0 to 760),         "askRuedi" to (460 to 760),       "Coding Agent" to (920 to 760),
            ),
            sides = peopleSides,
        ),
        View(
            "askRuedi: containers", CONTAINER, "askRuedi",
            "One server, which also delivers the web UI, and the database and file storage it keeps its data in.",
            layout = mapOf(
                "Solution Architect" to (0 to 0),     "Product Owner" to (460 to 0),    "Software Engineer" to (920 to 0),
                "Wiki" to (460 to 260),
                "AI Assistant" to (0 to 760),         "Ruedi Server" to (460 to 760),   "Coding Agent" to (920 to 760),
                "Database" to (230 to 1100),          "File Storage" to (690 to 1100),
            ),
            sides = peopleSides,
        ),
        View(
            "Ruedi Server: components", COMPONENT, "Ruedi Server",
            "The web UI, the three APIs, the services behind them, and how they reach the stores.",
            // The web UI above the REST API it calls; the APIs, then the services, then the connections to the stores.
            // The Health API's line drops through the gap between View and Technology Service to the database connection.
            layout = mapOf(
                "Web UI" to (200 to 0),
                "REST API" to (200 to 300),           "MCP Server" to (600 to 300),       "Health API" to (1000 to 300),
                "Workspace Service" to (0 to 600),    "Model Services" to (400 to 600),
                "View Service" to (800 to 600),       "Technology Service" to (1200 to 600),
                "Database Connection" to (1000 to 900), "File Storage Access" to (1300 to 900),
                "Database" to (1000 to 1200),         "File Storage" to (1300 to 1200),
            ),
        ),
    )
}
