FROM oven/bun:1.4 AS builder
WORKDIR /app
COPY package.json ./
# patchedDependencies in package.json point here; bun install fails without it.
COPY patches ./patches
RUN bun install
# Warm Next after its cache hooks are ready so SQLite migrations run on boot.
RUN runtime=node_modules/next-bun-compile/dist/runtime/serve.js && \
    test "$(grep -Fc 'const shutdown = async () =>' "$runtime")" = 1 && \
    sed -i '/const shutdown = async () =>/i\  if (process.env.TURSO_DATABASE_URL?.startsWith("file:")) handler = await getHandlerOnce();' "$runtime"
COPY . .
# Next adds its own robots tag on errors, outside the metadata API.
RUN runtime=node_modules/next-bun-compile/dist/runtime/serve.js && \
    test "$(grep -Fc 'const bridgeLazy = async' "$runtime")" = 1 && \
    sed -i '/const bridgeLazy = async/,/^  };/s/return bridge(req, server);/return errorRobots(await bridge(req, server));/' "$runtime" && \
    grep -q 'return errorRobots(' "$runtime" && \
    sed 's/^module.exports = //' scripts/release/error-robots.js >> "$runtime"
RUN mkdir -p /app/data
# The Docker context excludes all private env files.
RUN cp .env.public .env
ENV STANDALONE=1
ENV NEXT_ADAPTER_PATH=next-bun-compile
ENV NEXT_BUN_COMPILE_VERBOSE=1
# next-bun-compile 2 writes <NBC_OUT>/<NBC_BINARY>, defaulting to dist/app
ENV NBC_OUT=.
ENV NBC_BINARY=server
# Browser .map files stay out of the served binary; the build copies them aside for GlitchTip.
ENV NBC_PRIVATE_SOURCEMAPS=1
ARG TARGETARCH
ARG GIT_SHA=dev
ENV NEXT_PUBLIC_RELEASE_VERSION=$GIT_SHA \
    NEXT_PUBLIC_GIT_SHA=$GIT_SHA
# Supplied ARGs are in the build command's environment and override .env defaults.
ARG NEXT_PUBLIC_URL
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_NAME
# Overrides package.json "version" in the footer when supplied.
ARG NEXT_PUBLIC_APP_VERSION
ARG NEXT_PUBLIC_CARDS_URL
ARG NEXT_PUBLIC_STATUS_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_DISCORD_URL
ARG NEXT_PUBLIC_DISCORD_REWARDS_ENABLED
# Operator information is public on the built site.
ARG NEXT_PUBLIC_LEGAL_NAME
ARG NEXT_PUBLIC_LEGAL_ADDRESS
ARG NEXT_PUBLIC_LEGAL_VAT_ID
ENV NEXT_PUBLIC_LEGAL_NAME=$NEXT_PUBLIC_LEGAL_NAME \
    NEXT_PUBLIC_LEGAL_ADDRESS=$NEXT_PUBLIC_LEGAL_ADDRESS \
    NEXT_PUBLIC_LEGAL_VAT_ID=$NEXT_PUBLIC_LEGAL_VAT_ID
ENV NEXT_DEPLOYMENT_ID=$GIT_SHA
RUN --mount=type=cache,target=/app/.next/cache \
    NBC_TARGET=bun-linux-$([ "$TARGETARCH" = arm64 ] && echo arm64 || echo x64) bun run build
# Browser source maps stay out of the served assets; k8s/sourcemaps.yaml uploads them to GlitchTip by
# debug id. GlitchTip only applies a map uploaded together with its minified file, so the .js go too.
RUN mkdir -p /app/sourcemaps && cd .next/static && find . \( -name '*.map' -o -name '*.js' \) -exec cp --parents {} /app/sourcemaps/ \;
# Server chunks and their maps the same way, so server stacks resolve to source lines too.
RUN mkdir -p /app/sourcemaps/server && cd .next/server && find . \( -name '*.js.map' -o -name '*.js' \) -exec cp --parents {} /app/sourcemaps/server/ \;

FROM gcr.io/distroless/cc-debian12:nonroot@sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f AS prod
WORKDIR /app
ENV NODE_ENV=production STANDALONE=1
ARG GIT_SHA=dev
ENV NEXT_DEPLOYMENT_ID=$GIT_SHA
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
# the binary extracts its runtime tree here on first start and runs with it as cwd
ENV NBC_RUNTIME_DIR=/app
COPY --from=builder --chown=nonroot:nonroot /app/server ./server
COPY --from=builder --chown=nonroot:nonroot /app/data ./data
COPY --from=builder --chown=nonroot:nonroot /app/sourcemaps ./sourcemaps
EXPOSE 3000
ENTRYPOINT ["./server"]
