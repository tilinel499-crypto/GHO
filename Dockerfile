FROM node:22-bookworm-slim AS frontend-build

WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm test && npm run build

FROM maven:3.9.16-eclipse-temurin-25-noble AS backend-build

WORKDIR /workspace/backend
COPY backend/pom.xml ./
COPY backend/src ./src
COPY --from=frontend-build /workspace/frontend/dist ./src/main/resources/static
RUN mvn --batch-mode --no-transfer-progress verify

FROM eclipse-temurin:25-jre-noble AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends gosu postgresql-client-16 \
    && groupadd --system app \
    && useradd --system --gid app --home-dir /app app \
    && mkdir -p /app /var/data/gho/evidence /var/data/gho/backups \
    && chown -R app:app /app /var/data/gho \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=backend-build --chown=app:app /workspace/backend/target/backend-0.0.1-SNAPSHOT.jar /app/app.jar
COPY docker-entrypoint.sh /usr/local/bin/gho-entrypoint
RUN chmod 755 /usr/local/bin/gho-entrypoint

ENV GHO_EVIDENCE_DIRECTORY=/var/data/gho/evidence \
    GHO_BACKUP_DIRECTORY=/var/data/gho/backups

EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/gho-entrypoint"]
