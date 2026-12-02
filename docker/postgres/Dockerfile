# PostgreSQL 18 with Towncrier's role bootstrap baked in (constitution §11.7, §13.2).
# Baking the init script avoids host bind mounts, which some Docker hosts restrict.
FROM postgres:19-alpine
COPY init/ /docker-entrypoint-initdb.d/
