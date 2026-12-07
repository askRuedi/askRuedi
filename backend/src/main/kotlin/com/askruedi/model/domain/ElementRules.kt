package com.askruedi.model.domain

private val STATIC = setOf(Kind.PERSON, Kind.SOFTWARE_SYSTEM, Kind.CONTAINER, Kind.COMPONENT)
private val DEPLOYMENT =
    setOf(Kind.DEPLOYMENT_NODE, Kind.INFRASTRUCTURE_NODE, Kind.SOFTWARE_SYSTEM_INSTANCE, Kind.CONTAINER_INSTANCE)

/** The kinds an element of [kind] may sit inside. Empty: it is top-level and can have no parent. */
fun parentKindsOf(kind: Kind): Set<Kind> = when (kind) {
    Kind.PERSON, Kind.SOFTWARE_SYSTEM -> emptySet()
    Kind.CONTAINER -> setOf(Kind.SOFTWARE_SYSTEM)
    Kind.COMPONENT -> setOf(Kind.CONTAINER)
    Kind.DEPLOYMENT_NODE, Kind.INFRASTRUCTURE_NODE, Kind.SOFTWARE_SYSTEM_INSTANCE, Kind.CONTAINER_INSTANCE ->
        setOf(Kind.DEPLOYMENT_NODE)
}

/** Whether an element of this kind must have a parent. A deployment node may also stand at the top of its environment. */
fun Kind.needsParent(): Boolean = parentKindsOf(this).isNotEmpty() && this != Kind.DEPLOYMENT_NODE

/** C4 asks for a technology on containers and components; nodes of a deployment carry one too. */
fun Kind.hasTechnology(): Boolean =
    this == Kind.CONTAINER || this == Kind.COMPONENT || this == Kind.DEPLOYMENT_NODE || this == Kind.INFRASTRUCTURE_NODE

/** Only a container says what sort of container it is: a database, an AI agent, a web app. */
fun Kind.hasContainerType(): Boolean = this == Kind.CONTAINER

/** Being outside the organisation is a fact about people and software systems; what is inside a system follows it. */
fun Kind.canBeExternal(): Boolean = this == Kind.PERSON || this == Kind.SOFTWARE_SYSTEM

/** People, software systems, containers and components can be put into a group of their parent. */
fun Kind.hasGroup(): Boolean = this in STATIC

/** The four kinds that describe where software runs. Each belongs to one deployment environment. */
fun Kind.isDeployment(): Boolean = this in DEPLOYMENT

/** An instance stands for a software system or container running on a deployment node. It has no name of its own. */
fun Kind.isInstance(): Boolean = instantiates(this) != null

/** The kind of element an instance of [kind] is an instance of; null if [kind] is not an instance. */
fun instantiates(kind: Kind): Kind? = when (kind) {
    Kind.SOFTWARE_SYSTEM_INSTANCE -> Kind.SOFTWARE_SYSTEM
    Kind.CONTAINER_INSTANCE -> Kind.CONTAINER
    else -> null
}

/** Only a deployment node says how many of it there are. */
fun Kind.hasInstances(): Boolean = this == Kind.DEPLOYMENT_NODE

/** How many of a deployment node there are: a whole number, or a range whose upper end may be open (N). */
const val INSTANCES_PATTERN = """^\d+(\.\.(\d+|N))?$"""
const val DEFAULT_INSTANCES = "1"

fun validInstances(value: String): Boolean {
    if (!Regex(INSTANCES_PATTERN).matches(value)) return false
    val ends = value.split("..")
    val low = ends[0].toBigInteger()
    val high = ends.getOrNull(1)?.takeIf { it != "N" }?.toBigInteger()
    return high == null || high >= low
}

/**
 * Whether a relationship may lead from an element of kind [source] to one of kind [target].
 * c4model.com does not say; this is the table of Structurizr, the C4 author's own tool. Instances
 * have no relationships with each other: those follow from the relationships of what they instantiate.
 */
fun mayConnect(source: Kind, target: Kind): Boolean = when (source) {
    Kind.PERSON, Kind.SOFTWARE_SYSTEM, Kind.CONTAINER, Kind.COMPONENT -> target in STATIC
    Kind.DEPLOYMENT_NODE -> target == Kind.DEPLOYMENT_NODE
    Kind.INFRASTRUCTURE_NODE -> target in DEPLOYMENT
    Kind.SOFTWARE_SYSTEM_INSTANCE, Kind.CONTAINER_INSTANCE -> target == Kind.INFRASTRUCTURE_NODE
}
