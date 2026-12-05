plugins {
    id("io.quarkus")
}

dependencies {
    implementation(project(":model"))
    // Builds ui/ during the Gradle build and serves it at /.
    implementation("io.quarkiverse.quinoa:quarkus-quinoa:4.0.1")
    testImplementation("io.quarkus:quarkus-junit")
    testImplementation("io.rest-assured:rest-assured")
    testImplementation("io.quarkiverse.mcp:quarkus-mcp-server-test:3.0.0.Alpha1")
}

// Quinoa builds ui/ inside the Quarkus build, where Gradle cannot see it. Naming the UI's
// files as inputs keeps Gradle from calling the build up to date after a change to the UI.
val uiSources = fileTree("../ui") {
    include("src/**", "index.html", "package.json", "package-lock.json", "vite.config.ts", "tsconfig*.json")
}
tasks.withType<io.quarkus.gradle.tasks.QuarkusBuildTask>().configureEach {
    inputs.files(uiSources).withPropertyName("uiSources").withPathSensitivity(PathSensitivity.RELATIVE)
}

// Tests run against SQLite unless told otherwise:
//   ./gradlew :app:test -Pdb=mysql    (or postgres), with the database from scripts/test-databases.sh
tasks.withType<Test> {
    val db = (project.findProperty("db") as String?) ?: "sqlite"
    val file = layout.buildDirectory.file("test-db/ruedi-test.db").get().asFile
    doFirst { file.parentFile.deleteRecursively() }
    systemProperty("ruedi.db.kind", db)
    when (db) {
        "sqlite" -> systemProperty("ruedi.db.path", file.absolutePath)
        "mysql" -> {
            systemProperty("ruedi.db.url", "jdbc:mysql://127.0.0.1:13306/ruedi")
            systemProperty("ruedi.db.username", "root")
            systemProperty("ruedi.db.password", "ruedi-test")
        }
        "postgres" -> {
            systemProperty("ruedi.db.url", "jdbc:postgresql://127.0.0.1:15432/ruedi")
            systemProperty("ruedi.db.username", "postgres")
            systemProperty("ruedi.db.password", "ruedi-test")
        }
        else -> error("Unknown -Pdb=$db; use sqlite, mysql or postgres")
    }
    inputs.property("db", db)
}
