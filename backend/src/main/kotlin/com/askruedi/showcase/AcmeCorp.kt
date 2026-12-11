package com.askruedi.showcase

import com.askruedi.model.domain.ContainerType
import com.askruedi.technology.domain.Category
import com.askruedi.technology.domain.Lifecycle
import com.askruedi.technology.domain.Lifecycle.ACTIVE
import com.askruedi.technology.domain.Lifecycle.DEPRECATED
import com.askruedi.technology.domain.Radar
import com.askruedi.technology.domain.Radar.ADOPT
import com.askruedi.technology.domain.Radar.ASSESS
import com.askruedi.technology.domain.Radar.HOLD
import com.askruedi.technology.domain.Radar.TRIAL
import com.askruedi.model.domain.ContainerType.AI_AGENT
import com.askruedi.model.domain.ContainerType.API
import com.askruedi.model.domain.ContainerType.DATABASE
import com.askruedi.model.domain.ContainerType.MESSAGE_BROKER
import com.askruedi.model.domain.ContainerType.MOBILE_APP
import com.askruedi.model.domain.ContainerType.SERVICE
import com.askruedi.model.domain.ContainerType.WEB_APP
import com.askruedi.model.domain.ContainerType.WORKER
import com.askruedi.views.domain.ViewKind
import com.askruedi.views.domain.ViewKind.COMPONENT
import com.askruedi.views.domain.ViewKind.CONTAINER
import com.askruedi.views.domain.ViewKind.SYSTEM_CONTEXT
import com.askruedi.views.domain.ViewKind.SYSTEM_LANDSCAPE

/**
 * What the showcase workspace holds: the software of Acme Corp, a fictional online retailer. It is
 * written down as the tables of the design (docs/superpowers/specs/2026-12-07-showcase-workspace-design.md),
 * in the same order, so the two can be compared line by line. Elements and groups are named; the
 * [ShowcaseSeeder] turns the names into ids as it makes them. All names are invented.
 */
internal object AcmeCorp {

    const val KEY = "acme"
    const val NAME = "Acme Corp"
    const val DESCRIPTION = "A showcase: the software of a fictional online retailer, to explore what Ruedi's Model " +
        "and Views can do. Change it or delete it as you like."

    /** Groups of the workspace, for people and software systems. */
    val groups = listOf("Sales", "Logistics", "Customer Care")

    val people = listOf(
        //     Name                External  Group            Description
        Person("Customer",          true,    null,            "Buys from Acme online, in the browser or on the phone"),
        Person("Support Agent",     false,   "Customer Care", "Helps customers with their orders, returns and questions"),
        Person("Warehouse Worker",  false,   "Logistics",     "Picks, packs and ships the orders in Acme's warehouse"),
    )

    val softwareSystems = listOf(
        //             Name                External  Group            What it is
        SoftwareSystem("Online Shop",      false,    "Sales",         "Where customers browse the catalogue and place orders"),
        SoftwareSystem("Warehouse System", false,    "Logistics",     "Tracks stock and directs picking and shipping"),
        SoftwareSystem("Support Desk",     false,    "Customer Care", "Tickets, returns and conversations with customers"),
        SoftwareSystem("Payment Provider", true,     null,            "Takes card payments"),
        SoftwareSystem("Parcel Carrier",   true,     null,            "Delivers parcels and reports where they are"),
        SoftwareSystem("Email Service",    true,     null,            "Sends order confirmations and other mail"),
    )

    /**
     * The catalogue the model below takes its technologies from, made before any element is.
     * Well-known ones are added from Ruedi's starters, by key, and so come with their logo and
     * category; the rest are Acme's own entries. Every technology text further down names
     * entries of this catalogue, so the showcase adds nothing to it by accident.
     */
    val starters = listOf(
        "react", "typescript", "kotlin", "quarkus", "python", "postgresql", "apachekafka", "grpc", "rest", "https",
        "amazonwebservices", "kubernetes",
    )

    val technologies = listOf(
        //         Name                         Category                       Icon            Description
        Technology("Kotlin Multiplatform",      Category.FRAMEWORK_LIBRARY,    "devicon:kotlin", "Kotlin code shared between Android and iOS"),
        Technology("Exposed",                   Category.FRAMEWORK_LIBRARY,    null,           "Kotlin SQL library"),
        Technology("LLM API",                   Category.PROTOCOL_INTEGRATION, "bot",          "The API of a hosted language model"),
        Technology("JSON",                      Category.PROTOCOL_INTEGRATION, "devicon:json", "Data format"),
        Technology("JDBC",                      Category.PROTOCOL_INTEGRATION, "database",     "Java's database connectivity API"),
        Technology("SMTP",                      Category.PROTOCOL_INTEGRATION, "mail",         "Mail transfer protocol"),
        Technology("Webhook",                   Category.PROTOCOL_INTEGRATION, "workflow",     "HTTP callback from another system"),
        Technology("Application Load Balancer", Category.PLATFORM_RUNTIME,     "network",      "AWS's load balancer for HTTP"),
        Technology("Amazon EKS",                Category.PLATFORM_RUNTIME,     "cloud",        "AWS's managed Kubernetes"),
        Technology("Amazon RDS",                Category.DATA_STORAGE,         "database",     "AWS's managed relational databases"),
    )

    /**
     * What Acme thinks of each of them: where it stands in its life there, and what its architects
     * recommend. A showcase has to have opinions for the radar and the health check to show anything;
     * they are Acme's, a fictional company's, and say nothing about the technologies themselves.
     */
    val opinions = listOf(
        //      Technology                   Lifecycle   Radar   Why, where it is not simply in use and liked
        Opinion("Kotlin",                    ACTIVE,     ADOPT),
        Opinion("Quarkus",                   ACTIVE,     ADOPT),
        Opinion("TypeScript",                ACTIVE,     ADOPT),
        Opinion("React",                     ACTIVE,     ADOPT),
        Opinion("PostgreSQL",                ACTIVE,     ADOPT),
        Opinion("Kafka",                     ACTIVE,     ADOPT),
        Opinion("Kubernetes",                ACTIVE,     ADOPT),
        Opinion("AWS",                       ACTIVE,     ADOPT),
        Opinion("Amazon EKS",                ACTIVE,     ADOPT),
        Opinion("Amazon RDS",                ACTIVE,     ADOPT),
        Opinion("Application Load Balancer", ACTIVE,     ADOPT),
        Opinion("HTTPS",                     ACTIVE,     ADOPT),
        Opinion("JSON",                      ACTIVE,     ADOPT),
        Opinion("REST",                      ACTIVE,     ADOPT),
        Opinion("gRPC",                      ACTIVE,     TRIAL,  "Used between the Shop API and the Order Service; to be judged after a year in production"),
        Opinion("Kotlin Multiplatform",      ACTIVE,     TRIAL,  "One code base for both phones; the Mobile App is the trial"),
        Opinion("Python",                    ACTIVE,     TRIAL,  "Only where the machine learning libraries are needed"),
        Opinion("Exposed",                   ACTIVE,     ASSESS, "Tried in the Order Service in place of plain JDBC"),
        Opinion("LLM API",                   ACTIVE,     ASSESS, "The Recommendation Agent shows what a language model is worth here"),
        Opinion("Webhook",                   ACTIVE,     ASSESS, "Simple, but the carrier's calls are hard to replay when one is lost"),
        Opinion("SMTP",                      ACTIVE,     HOLD,   "New mail goes through the Email Service's API"),
        Opinion("JDBC",                      DEPRECATED, HOLD,   "No new plain JDBC: read and write through Exposed"),
    )

    val onlineShop = Containers(
        of = "Online Shop",
        groups = listOf("Storefront", "Backend", "Data"),
        containers = listOf(
            //        Name                    Type            Technology              Group         Description
            Container("Web Shop",             WEB_APP,        "React, TypeScript",    "Storefront", "The shop in the browser, where customers find products and check out"),
            Container("Mobile App",           MOBILE_APP,     "Kotlin Multiplatform", "Storefront", "The shop on Android and iOS phones"),
            Container("Shop API",             API,            "Kotlin, Quarkus",      "Backend",    "Serves the catalogue and takes orders for the web shop and the app"),
            Container("Order Service",        SERVICE,        "Kotlin, Quarkus",      "Backend",    "Checks out orders, takes payment and hands paid orders to the warehouse"),
            Container("Recommendation Agent", AI_AGENT,       "Python, LLM API",      "Backend",    "Suggests products a customer may like, with the help of a language model"),
            Container("Order Database",       DATABASE,       "PostgreSQL",           "Data",       "Holds the orders, their lines and their state"),
            Container("Event Bus",            MESSAGE_BROKER, "Kafka",                "Data",       "Carries events such as paid orders from one system to another"),
        ),
    )

    val orderService = Components(
        of = "Order Service",
        groups = listOf("Adapters"),
        components = listOf(
            //        Name                   Technology        Group       Description
            Component("Checkout Controller", "REST",           null,       "Takes a checkout from the Shop API and sees it through"),
            Component("Order Repository",    "Exposed",        null,       "Reads and writes orders in the Order Database"),
            Component("Payment Client",      "REST",           "Adapters", "Asks the Payment Provider to charge the customer's card"),
            Component("Shipping Notifier",   "Kafka",          "Adapters", "Tells the warehouse that an order is paid and can be shipped"),
        ),
    )

    val warehouseSystem = Containers(
        of = "Warehouse System",
        groups = emptyList(),
        containers = listOf(
            //        Name              Type      Technology         Group  Description
            Container("Warehouse API",  API,      "Kotlin, Quarkus", null,  "Answers questions about stock and books shipments with the carrier"),
            Container("Picking Worker", WORKER,   "Kotlin",          null,  "Turns paid orders into picking lists and reserves the stock"),
            Container("Stock Database", DATABASE, "PostgreSQL",      null,  "Holds stock levels and reservations"),
        ),
    )

    val relationships = listOf(
        //           Source                 Target                  Description                              Technology
        Relationship("Customer",            "Web Shop",             "Browses and orders",                    "HTTPS"),
        Relationship("Customer",            "Mobile App",           "Browses and orders",                    "HTTPS"),
        Relationship("Customer",            "Support Desk",         "Asks for help",                         null),
        Relationship("Web Shop",            "Shop API",             "Loads the catalogue and places orders", "JSON, HTTPS"),
        Relationship("Mobile App",          "Shop API",             "Loads the catalogue and places orders", "JSON, HTTPS"),
        Relationship("Shop API",            "Order Service",        "Hands over checkouts",                  "gRPC"),
        Relationship("Shop API",            "Recommendation Agent", "Asks for product suggestions",          "JSON, HTTPS"),
        Relationship("Checkout Controller", "Order Repository",     "Stores the order",                      null),
        Relationship("Order Repository",    "Order Database",       "Reads and writes orders",               "JDBC"),
        Relationship("Checkout Controller", "Payment Client",       "Charges the card",                      null),
        Relationship("Payment Client",      "Payment Provider",     "Takes the payment",                     "JSON, HTTPS"),
        Relationship("Checkout Controller", "Shipping Notifier",    "Announces a paid order",                null),
        Relationship("Shipping Notifier",   "Event Bus",            "Publishes paid orders",                 "Kafka"),
        Relationship("Order Service",       "Email Service",        "Sends order confirmations",             "SMTP"),
        Relationship("Picking Worker",      "Event Bus",            "Reads paid orders",                     "Kafka"),
        Relationship("Picking Worker",      "Stock Database",       "Reserves stock",                        "JDBC"),
        Relationship("Warehouse API",       "Stock Database",       "Reads stock levels",                    "JDBC"),
        Relationship("Warehouse Worker",    "Warehouse System",     "Picks and packs orders",                null),
        Relationship("Warehouse API",       "Parcel Carrier",       "Books shipments",                       "JSON, HTTPS"),
        Relationship("Parcel Carrier",      "Warehouse API",        "Reports delivery status",               "Webhook"),
        Relationship("Support Agent",       "Support Desk",         "Handles tickets and returns",           null),
        Relationship("Support Desk",        "Online Shop",          "Looks up orders",                       "JSON, HTTPS"),
    )

    val production = Environment(
        name = "Production",
        description = "How Acme runs the Online Shop for its customers.",
        nodes = listOf(
            DeploymentNode(
                "Cloud Region", "AWS", instances = null,
                description = "The cloud region in Frankfurt where the Online Shop runs",
                infrastructure = listOf(
                    InfrastructureNode("Load Balancer", "Application Load Balancer", "Spreads incoming requests over the copies of the Shop API"),
                ),
                nodes = listOf(
                    DeploymentNode(
                        "Kubernetes Cluster", "Kubernetes, Amazon EKS", instances = "3",
                        description = "Runs the Shop API and the Order Service in containers",
                        containerInstances = listOf("Shop API", "Order Service"),
                    ),
                    DeploymentNode(
                        "Managed Database", "Amazon RDS, PostgreSQL", instances = null,
                        description = "Runs the Order Database as a service of the cloud provider",
                        containerInstances = listOf("Order Database"),
                    ),
                ),
            ),
        ),
        // From an infrastructure node to the instance of a container in the same environment.
        relationships = listOf(
            Relationship("Load Balancer", "Shop API", "Routes requests to", "HTTPS"),
        ),
    )

    val views = listOf(
        //   Name                         Kind              Scope            Description
        View("Acme landscape",            SYSTEM_LANDSCAPE, null,            "Everyone and every system around Acme's online business, at a glance."),
        View("Online Shop: context",      SYSTEM_CONTEXT,   "Online Shop",   "The Online Shop with the people who use it and the systems it works with."),
        View("Online Shop: containers",   CONTAINER,        "Online Shop",   "The applications and data stores that make up the Online Shop, and what they talk to."),
        View("Order Service: components", COMPONENT,        "Order Service", "The parts of the Order Service and how a checkout passes through them."),
    )

    /**
     * Added to Online Shop after the views are made, so that the container diagram shows the notice
     * "1 container fits this view and is not on it: Audit Log".
     */
    val auditLog = Container("Audit Log", DATABASE, "PostgreSQL", "Data", "Keeps a record of every change to an order")
    val auditLogRelationship = Relationship("Order Service", "Audit Log", "Records every change to an order", "JDBC")

    data class Technology(val name: String, val category: Category, val icon: String?, val description: String)

    data class Opinion(val technology: String, val lifecycle: Lifecycle, val radar: Radar, val rationale: String? = null)

    data class Person(val name: String, val external: Boolean, val group: String?, val description: String)

    data class SoftwareSystem(val name: String, val external: Boolean, val group: String?, val description: String)

    data class Container(val name: String, val type: ContainerType, val technology: String, val group: String?, val description: String)

    data class Component(val name: String, val technology: String, val group: String?, val description: String)

    /** The containers of the software system [of], and the groups they are in. */
    data class Containers(val of: String, val groups: List<String>, val containers: List<Container>)

    /** The components of the container [of], and the groups they are in. */
    data class Components(val of: String, val groups: List<String>, val components: List<Component>)

    /** Between two elements, by name. In a deployment the target may be the instance of a container, by that container's name. */
    data class Relationship(val source: String, val target: String, val description: String, val technology: String?)

    data class Environment(
        val name: String,
        val description: String,
        val nodes: List<DeploymentNode>,
        val relationships: List<Relationship>,
    )

    /** [instances] is how many there are; null means one. [containerInstances] name the containers that run on it. */
    data class DeploymentNode(
        val name: String,
        val technology: String,
        val instances: String?,
        val description: String,
        val infrastructure: List<InfrastructureNode> = emptyList(),
        val nodes: List<DeploymentNode> = emptyList(),
        val containerInstances: List<String> = emptyList(),
    )

    data class InfrastructureNode(val name: String, val technology: String, val description: String)

    /** [scope] is the name of the software system or container the view is about; none for a landscape. */
    data class View(val name: String, val kind: ViewKind, val scope: String?, val description: String)
}
