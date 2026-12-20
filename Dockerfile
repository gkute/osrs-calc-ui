# Build stage: Red Hat Hardened Image (https://images.redhat.com), runs as the
# non-root user 65532. /app is the directory the image makes writable for it.
FROM registry.access.redhat.com/hi/nodejs:26-builder AS build
WORKDIR /app

COPY --chown=65532:0 package.json package-lock.json ./
RUN npm ci

COPY --chown=65532:0 . .
RUN npm run build

# Lua dependencies stage. Only the "fat" OpenResty image has opm (it needs
# perl and curl), so lua-resty-http is fetched here and copied into the slim
# runtime image below. Nothing else from this stage ships.
FROM openresty/openresty:alpine-fat AS lua-deps
RUN opm get ledgetech/lua-resty-http

# Runtime stage — OpenResty (nginx + LuaJIT) for GCP SA identity-token proxy.
# The slim image is the same OpenResty build as alpine-fat without the build
# tools, perl and opm.
FROM openresty/openresty:alpine AS runtime

# Install ca-certificates so OpenResty can verify TLS certs when
# ssl_verify = true (not present in Alpine by default).
RUN apk add --no-cache ca-certificates

# lua-resty-http lets the Lua code call the GCP metadata server and the
# upstream API over HTTPS. opm installs into site/lualib, which is on
# OpenResty's default lua_package_path.
COPY --from=lua-deps /usr/local/openresty/site/lualib /usr/local/openresty/site/lualib

COPY --from=build /app/dist/osrs-calc-ui/browser /usr/share/nginx/html

# Replace the default OpenResty nginx.conf with ours (includes http-level
# lua_shared_dict and the /api BFF proxy block).
COPY nginx.conf /usr/local/openresty/nginx/conf/nginx.conf

EXPOSE 8080

CMD ["openresty", "-g", "daemon off;"]
