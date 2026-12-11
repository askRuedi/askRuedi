plugins {
    kotlin("jvm") version "2.4.20"
    kotlin("plugin.allopen") version "2.4.20"
    kotlin("plugin.serialization") version "2.4.20"
    id("io.quarkus") version "4.0.1"
}

group = "com.askruedi"
// A release build names its version: ./gradlew :backend:build -Prelease=1.2.3
version = providers.gradleProperty("release").getOrElse("0.1.0-SNAPSHOT")

repositories { mavenCentral() }

kotlin {
    jvmToolchain(25)
    compilerOptions { javaParameters.set(true) }
}

// Quarkus needs to subclass beans and resources; Kotlin classes are final by default.
allOpen {
    annotation("jakarta.ws.rs.Path")
    annotation("jakarta.enterprise.context.ApplicationScoped")
    annotation("jakarta.inject.Singleton")
    annotation("io.quarkus.test.junit.QuarkusTest")
}

dependencies {
    implementation(enforcedPlatform("io.quarkus.platform:quarkus-bom:4.0.1"))
    implementation("io.quarkus:quarkus-kotlin")
    implementation("io.quarkus:quarkus-arc")
    implementation("io.quarkus:quarkus-rest")
    implementation("io.quarkus:quarkus-rest-kotlin-serialization")
    implementation("io.quarkus:quarkus-smallrye-openapi")
    implementation("io.quarkus:quarkus-smallrye-health")
    implementation("io.quarkus:quarkus-config-yaml")
    // The platform BOM pins 2.1.0, which is built for Quarkus 3 and fails on Quarkus 4.
    implementation("io.quarkiverse.mcp:quarkus-mcp-server-http:3.0.0.Alpha1")
    // Builds ../frontend during the Gradle build and serves it at /.
    implementation("io.quarkiverse.quinoa:quarkus-quinoa:4.0.1")

    // Database: ruedi owns its pool, because Quarkus fixes the database kind at build time.
    implementation("org.jetbrains.exposed:exposed-core:1.6.1")
    implementation("org.jetbrains.exposed:exposed-jdbc:1.6.1")
    implementation("com.zaxxer:HikariCP:7.1.0")
    implementation("org.flywaydb:flyway-core")
    implementation("org.flywaydb:flyway-mysql")
    implementation("org.flywaydb:flyway-database-postgresql")
    runtimeOnly("org.xerial:sqlite-jdbc:3.54.1.0")
    runtimeOnly("org.postgresql:postgresql")
    runtimeOnly("com.mysql:mysql-connector-j")

    // Arranges the cards of a view (Eclipse Layout Kernel, EPL-2.0; see THIRD-PARTY-NOTICES.md).
    implementation("org.eclipse.elk:org.eclipse.elk.core:0.12.2")
    implementation("org.eclipse.elk:org.eclipse.elk.alg.layered:0.12.2")
    // The layered algorithm needs Xtend's runtime library (EPL-2.0), which its published POM leaves out.
    implementation("org.eclipse.xtext:org.eclipse.xtext.xbase.lib:2.45.0")

    testImplementation("io.quarkus:quarkus-junit")
    // Writes build/jacoco-report/jacoco.xml after the tests, for Sonar.
    testImplementation("io.quarkus:quarkus-jacoco")
    testImplementation("io.rest-assured:rest-assured")
    testImplementation("io.quarkiverse.mcp:quarkus-mcp-server-test:3.0.0.Alpha1")
}

// Quinoa builds ../frontend inside the Quarkus build, where Gradle cannot see it. Naming its
// files as inputs keeps Gradle from calling the build up to date after a frontend change.
val frontendSources = fileTree("../frontend") {
    include("src/**", "public/**", "index.html", "package.json", "package-lock.json", "vite.config.ts", "tsconfig*.json")
}
tasks.withType<io.quarkus.gradle.tasks.QuarkusBuildTask>().configureEach {
    inputs.files(frontendSources).withPropertyName("frontendSources").withPathSensitivity(PathSensitivity.RELATIVE)
}

// Tests run against SQLite unless told otherwise:
//   ./gradlew :backend:test -Pdb=mysql    (or postgres), with the databases from backend/scripts/test-databases.sh
tasks.withType<Test> {
    useJUnitPlatform()
    val db = (project.findProperty("db") as String?) ?: "sqlite"
    val file = layout.buildDirectory.file("test-db/ruedi-test.db").get().asFile
    doFirst { file.parentFile.deleteRecursively() }
    systemProperty("ruedi.db.kind", db)
    // The tests expect an empty install; the showcase's own tests switch it on or call it directly.
    systemProperty("ruedi.showcase.enabled", "false")
    // Uploaded files of the tests go to the build folder, not to ./ruedi-data.
    systemProperty("ruedi.storage.local.root", layout.buildDirectory.dir("test-files").get().asFile.absolutePath)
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
