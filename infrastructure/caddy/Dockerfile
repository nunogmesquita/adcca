# The reverse proxy image the backend instance runs (see backend-stack.ts, which reads the FROM
# line below and puts it in the user-data). This file is never built; it exists so Dependabot's
# docker ecosystem can see the pin and open a PR when Caddy publishes a new digest.
#
# Pinned by digest of the multi-arch index, so the instance runs the same image after a
# replacement as before it, and an upstream tag move cannot change production unreviewed.
FROM caddy:2-alpine@sha256:d8542f48d34a9cf4e4c11a478865229840e87e4c96ea3f439101f31a5d35f75f
