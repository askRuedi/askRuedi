package com.askruedi.technology.domain

import com.askruedi.core.text.nameKey
import kotlinx.serialization.Serializable

/**
 * A technology Ruedi can suggest: a definition that ships with the application, not an entry of
 * any catalogue. Adding one to a workspace makes an ordinary technology there, which is then the
 * workspace's own to change. The list below is the whole of it: it is changed by a release and
 * nowhere else, and a change never reaches technologies that were already added.
 *
 * It says what a thing is and nothing about whether to use it: no lifecycle, no recommendation,
 * no version.
 */
@Serializable
data class Starter(
    /** Stays the same across releases; a technology made from it remembers it. */
    val key: String,
    val name: String,
    val category: Category,
    /** An icon reference, as a technology has it: `devicon:angular`. */
    val icon: String?,
    val aliases: List<String> = emptyList(),
    /** More words it is found by. They do not become aliases. */
    val keywords: List<String> = emptyList(),
    val description: String? = null,
    val website: String? = null,
)

private fun starter(
    key: String, name: String, category: Category, description: String, website: String,
    aliases: List<String> = emptyList(), keywords: List<String> = emptyList(), icon: String? = key,
) = Starter(key, name, category, icon?.let { "$DEVICON$it" }, aliases, keywords, description, website)

private val L = Category.LANGUAGE
private val F = Category.FRAMEWORK_LIBRARY
private val P = Category.PLATFORM_RUNTIME
private val D = Category.DATA_STORAGE
private val I = Category.PROTOCOL_INTEGRATION
private val T = Category.TOOL

/** In the order they are offered before anything is typed: the first few are what most models start with. */
val STARTERS: List<Starter> = listOf(
    starter("java", "Java", L, "General-purpose programming language for the JVM", "https://dev.java"),
    starter("typescript", "TypeScript", L, "JavaScript with static types", "https://www.typescriptlang.org", listOf("TS")),
    starter("python", "Python", L, "General-purpose programming language", "https://www.python.org"),
    starter("postgresql", "PostgreSQL", D, "Relational database", "https://www.postgresql.org", listOf("Postgres")),
    starter("docker", "Docker", P, "Container runtime and image format", "https://www.docker.com"),
    starter("kubernetes", "Kubernetes", P, "Container orchestration", "https://kubernetes.io", listOf("K8s")),
    starter("react", "React", F, "Library for web user interfaces", "https://react.dev", listOf("React.js", "ReactJS")),
    starter("apachekafka", "Kafka", I, "Distributed event streaming", "https://kafka.apache.org", listOf("Apache Kafka")),

    starter("javascript", "JavaScript", L, "Programming language of the web", "https://developer.mozilla.org/docs/Web/JavaScript", listOf("JS"), listOf("ECMAScript")),
    starter("kotlin", "Kotlin", L, "Programming language for the JVM, Android and more", "https://kotlinlang.org"),
    starter("go", "Go", L, "Compiled programming language", "https://go.dev", listOf("Golang")),
    starter("csharp", "C#", L, "Programming language for .NET", "https://learn.microsoft.com/dotnet/csharp/", listOf("C Sharp", "CSharp")),
    starter("rust", "Rust", L, "Systems programming language", "https://www.rust-lang.org"),
    starter("php", "PHP", L, "Scripting language for the web", "https://www.php.net"),
    starter("ruby", "Ruby", L, "Dynamic programming language", "https://www.ruby-lang.org"),
    starter("swift", "Swift", L, "Programming language for Apple platforms and servers", "https://www.swift.org"),
    starter("cplusplus", "C++", L, "Compiled systems programming language", "https://isocpp.org", listOf("CPP")),

    starter("angular", "Angular", F, "Web application framework", "https://angular.dev"),
    // Not an alias of Angular: a different framework, at its end of life.
    starter("angularjs", "AngularJS", F, "The original 1.x web framework, before Angular", "https://angularjs.org", listOf("Angular.js")),
    starter("angularmaterial", "Angular Material", F, "Material Design components for Angular", "https://material.angular.dev"),
    starter("vuejs", "Vue.js", F, "Web application framework", "https://vuejs.org", listOf("Vue")),
    starter("svelte", "Svelte", F, "Compiled web user interface framework", "https://svelte.dev"),
    starter("nextjs", "Next.js", F, "React framework for full-stack web applications", "https://nextjs.org", listOf("NextJS")),
    starter("spring", "Spring Boot", F, "Java application framework", "https://spring.io/projects/spring-boot", keywords = listOf("Spring")),
    starter("quarkus", "Quarkus", F, "Java and Kotlin framework for cloud-native services", "https://quarkus.io"),
    starter("django", "Django", F, "Python web framework", "https://www.djangoproject.com"),
    starter("fastapi", "FastAPI", F, "Python framework for web APIs", "https://fastapi.tiangolo.com"),
    starter("flutter", "Flutter", F, "Toolkit for cross-platform user interfaces", "https://flutter.dev"),
    starter("tailwindcss", "Tailwind CSS", F, "Utility-first CSS framework", "https://tailwindcss.com", listOf("Tailwind")),

    starter("dot-net", ".NET", P, "Runtime and framework for C#, F# and Visual Basic", "https://dotnet.microsoft.com", listOf("dotnet")),
    starter("nodejs", "Node.js", P, "JavaScript runtime", "https://nodejs.org", listOf("Node", "NodeJS")),
    starter("nginx", "Nginx", P, "Web server and reverse proxy", "https://nginx.org"),
    starter("linux", "Linux", P, "Operating system kernel and family of systems", "https://www.kernel.org"),
    starter("amazonwebservices", "AWS", P, "Amazon's cloud platform", "https://aws.amazon.com", listOf("Amazon Web Services")),
    starter("azure", "Azure", P, "Microsoft's cloud platform", "https://azure.microsoft.com", listOf("Microsoft Azure")),
    starter("googlecloud", "Google Cloud", P, "Google's cloud platform", "https://cloud.google.com", listOf("GCP", "Google Cloud Platform")),

    starter("mysql", "MySQL", D, "Relational database", "https://www.mysql.com"),
    starter("mariadb", "MariaDB", D, "Relational database", "https://mariadb.org"),
    starter("sqlite", "SQLite", D, "Embedded relational database", "https://www.sqlite.org"),
    starter("microsoftsqlserver", "SQL Server", D, "Microsoft's relational database", "https://www.microsoft.com/sql-server", listOf("Microsoft SQL Server", "MSSQL")),
    starter("oracle", "Oracle Database", D, "Oracle's relational database", "https://www.oracle.com/database/", keywords = listOf("Oracle")),
    starter("mongodb", "MongoDB", D, "Document database", "https://www.mongodb.com", listOf("Mongo")),
    starter("redis", "Redis", D, "In-memory data store", "https://redis.io"),
    starter("elasticsearch", "Elasticsearch", D, "Search and analytics engine", "https://www.elastic.co/elasticsearch"),

    starter("rabbitmq", "RabbitMQ", I, "Message broker", "https://www.rabbitmq.com"),
    starter("grpc", "gRPC", I, "Remote procedure calls over HTTP/2", "https://grpc.io"),
    starter("graphql", "GraphQL", I, "Query language for APIs", "https://graphql.org"),
    // No logo in the library: these show their initial.
    starter("rest", "REST", I, "HTTP APIs in the REST style", "https://developer.mozilla.org/docs/Glossary/REST", listOf("REST API"), icon = null),
    starter("https", "HTTPS", I, "HTTP over TLS", "https://developer.mozilla.org/docs/Glossary/HTTPS", icon = null),

    starter("terraform", "Terraform", T, "Infrastructure as code", "https://developer.hashicorp.com/terraform"),
    starter("git", "Git", T, "Version control", "https://git-scm.com"),
    starter("github", "GitHub", T, "Code hosting and collaboration", "https://github.com"),
    starter("gitlab", "GitLab", T, "Code hosting and CI/CD", "https://about.gitlab.com"),
    starter("jenkins", "Jenkins", T, "Automation server for CI/CD", "https://www.jenkins.io"),
    starter("ansible", "Ansible", T, "Configuration management and automation", "https://www.ansible.com"),
    starter("helm", "Helm", T, "Package manager for Kubernetes", "https://helm.sh"),
    starter("gradle", "Gradle", T, "Build tool", "https://gradle.org"),
    starter("maven", "Maven", T, "Build tool for Java", "https://maven.apache.org", listOf("Apache Maven")),
    starter("prometheus", "Prometheus", T, "Monitoring and alerting", "https://prometheus.io"),
    starter("grafana", "Grafana", T, "Dashboards and observability", "https://grafana.com"),
)

/**
 * Those of [items] that [query] finds, best first: a name that is exactly the text, then one that
 * starts with it, then one that contains it, each group by name. Every other word a thing is found
 * by (alias, keyword) counts like its name, after it. A blank text finds everything, in the order given.
 */
fun <T> ranked(items: List<T>, query: String?, name: (T) -> String, others: (T) -> List<String>): List<T> {
    val needle = query?.let(::nameKey).orEmpty()
    if (needle.isEmpty()) return items
    fun rank(text: String): Int = nameKey(text).let {
        when {
            it == needle -> 0
            it.startsWith(needle) -> 1
            needle in it -> 2
            else -> 9
        }
    }
    return items.map { it to minOf(rank(name(it)) * 2, (others(it).minOfOrNull(::rank) ?: 9) * 2 + 1) }
        .filter { it.second < 18 }
        .sortedWith(compareBy({ it.second }, { nameKey(name(it.first)) }))
        .map { it.first }
}
