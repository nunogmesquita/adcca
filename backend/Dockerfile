# Pinned by digest of the multi-arch index (amd64 for CI, arm64 for the Graviton instance), so a
# rebuild of the same commit gets the same base and an upstream tag move cannot change production
# unreviewed. Dependabot's docker ecosystem (/backend) bumps the digest.
FROM eclipse-temurin:21-jre-alpine@sha256:ac05c3c42b7c2f1a52c9bd52f01041fa1958231b15ebeae7420429cbc5baf474
WORKDIR /app

# gnupg is left over from the base image's own build; the JRE never uses it, and it brings
# sqlite-libs (CVE-2026-119586, no fixed Alpine package yet) with it.
RUN apk update && apk upgrade --no-cache && apk del --no-cache gnupg && rm -rf /var/cache/apk/* \
    && addgroup -S app && adduser -S app -G app
USER app

# The Spring Boot jar, whatever the pom version (repackage leaves only *.jar.original beside it).
COPY target/adcca-service-*.jar app.jar

# Amazon RDS CA bundle (all regions), for sslmode=verify-full in application-prod.yaml.
# From https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem (fetched 2026-10-23).
# Shipped in the image together with the setting that needs it, so an instance never runs
# one without the other.
COPY certs/rds-global-bundle.pem /app/rds-global-bundle.pem

EXPOSE 8080

# Health signal for the host watchdog (adcca-watchdog.timer), which restarts the
# container when this reports unhealthy. `--restart always` alone only catches a
# container that has exited, not a JVM that is wedged but still holding the port.
# start-period covers Spring Boot's cold start; wget and grep are busybox builtins
# on Alpine, so this adds no packages.
# Liveness, not the aggregate /actuator/health: the aggregate includes the database, and
# restarting the JVM during an RDS maintenance window or blip only adds a cold start.
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/actuator/health/liveness 2>/dev/null | grep -q '"status":"UP"' || exit 1

# The business runs on Lisbon time: LocalDate.now() decides billing months, birthdays and
# receipt dates. Java ships its own zone database, so no tzdata package is needed.
# The heap may take 62% of the memory adcca-refresh.sh allows the container (868 of 1400 MB; Java's
# default is 25%). The rest of Java needs about 430 MB under load: a larger share would let a full heap
# reach the limit, and the kernel would kill the app. Under 1792 MB Java would also pick its
# single-threaded garbage collector, so G1 is named.
# Exit on OutOfMemoryError so `--restart always` brings back a clean JVM instead of a half-dead one.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=62", "-XX:+UseG1GC", "-XX:+ExitOnOutOfMemoryError", "-Duser.timezone=Europe/Lisbon", "-jar", "app.jar"]
