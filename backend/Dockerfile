FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN apk update && apk upgrade --no-cache && rm -rf /var/cache/apk/* \
    && addgroup -S app && adduser -S app -G app
USER app

ARG VERSION=0.0.1-SNAPSHOT
COPY target/adcca-service-${VERSION}.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
