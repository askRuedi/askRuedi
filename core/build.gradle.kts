dependencies {
    api("io.quarkus:quarkus-kotlin")
    api("io.quarkus:quarkus-arc")
    api("io.quarkus:quarkus-rest")
    api("io.quarkus:quarkus-rest-kotlin-serialization")
    api("io.quarkus:quarkus-smallrye-openapi")
    api("io.quarkus:quarkus-smallrye-health")
    api("io.quarkus:quarkus-config-yaml")
    // The platform BOM pins 2.1.0, which is built for Quarkus 3 and fails on Quarkus 4.
    api("io.quarkiverse.mcp:quarkus-mcp-server-http:3.0.0.Alpha1")

    // Database: ruedi owns its pool, because Quarkus fixes the database kind at build time.
    api("org.jetbrains.exposed:exposed-core:1.6.1")
    api("org.jetbrains.exposed:exposed-jdbc:1.6.1")
    implementation("com.zaxxer:HikariCP:7.1.0")
    implementation("org.flywaydb:flyway-core")
    implementation("org.flywaydb:flyway-mysql")
    implementation("org.flywaydb:flyway-database-postgresql")
    runtimeOnly("org.xerial:sqlite-jdbc:3.54.1.0")
    runtimeOnly("org.postgresql:postgresql")
    runtimeOnly("com.mysql:mysql-connector-j")
}
