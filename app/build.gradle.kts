plugins {
    id("io.quarkus")
}

dependencies {
    implementation(project(":model"))
    testImplementation("io.quarkus:quarkus-junit")
    testImplementation("io.rest-assured:rest-assured")
}
