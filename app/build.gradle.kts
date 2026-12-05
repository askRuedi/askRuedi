plugins {
    id("io.quarkus")
}

dependencies {
    implementation(project(":model"))
    testImplementation("io.quarkus:quarkus-junit")
    testImplementation("io.rest-assured:rest-assured")
    testImplementation("io.quarkiverse.mcp:quarkus-mcp-server-test:3.0.0.Alpha1")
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
