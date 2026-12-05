dependencies {
    api("io.quarkus:quarkus-kotlin")
    api("io.quarkus:quarkus-arc")
    api("io.quarkus:quarkus-rest")
    api("io.quarkus:quarkus-rest-kotlin-serialization")
    api("io.quarkus:quarkus-smallrye-openapi")
    api("io.quarkus:quarkus-smallrye-health")
    // The platform BOM pins 2.1.0, which is built for Quarkus 3 and fails on Quarkus 4.
    api("io.quarkiverse.mcp:quarkus-mcp-server-http:3.0.0.Alpha1")
}
