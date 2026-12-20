#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 || ( $# == 2 && $2 != --push ) ]]; then
  echo "Usage: $0 <git-ref> [--push]" >&2
  exit 2
fi

: "${WANMO_REGISTRY:?}" "${WEB_PROD_PUBLIC_URL:?}" "${WEB_PROD_API_URL:?}"
: "${WEB_TEST_PUBLIC_URL:?}" "${WEB_TEST_API_URL:?}"

ref=$1
tag=${ref#refs/tags/}
if [[ $tag == v* ]] && git show-ref --verify --quiet "refs/tags/$tag"; then
  ref=refs/tags/$tag
else
  tag=
fi
sha=$(git rev-parse --verify --end-of-options "$ref^{commit}")
tag=${tag:-dev-${sha:0:7}}

build() {
  local origin=${2%/} website_id=$4 host
  local -a analytics=()
  if [[ $website_id =~ [^[:space:]] ]]; then
    host=${origin#*://}
    host=${host%%/*}
    analytics=(
      --build-arg "NEXT_PUBLIC_UMAMI_SCRIPT_URL=/t/s.js"
      --build-arg "NEXT_PUBLIC_UMAMI_WEBSITE_ID=$website_id"
      --build-arg "NEXT_PUBLIC_UMAMI_HOST_URL=$origin/t"
      --build-arg "NEXT_PUBLIC_UMAMI_DOMAINS=${host%%:*}"
    )
  fi
  git archive "$sha" | docker build --platform linux/amd64 --load \
    --label "org.opencontainers.image.revision=$sha" \
    --label "org.opencontainers.image.version=$tag" \
    --build-arg "GIT_SHA=$sha" \
    --build-arg "NEXT_PUBLIC_URL=$2" \
    --build-arg "NEXT_PUBLIC_API_URL=$3" \
    "${analytics[@]}" \
    -t "$WANMO_REGISTRY/$1:$tag" -
}

build web "$WEB_PROD_PUBLIC_URL" "$WEB_PROD_API_URL" "${WEB_PROD_UMAMI_WEBSITE_ID:-}"
build web-test "$WEB_TEST_PUBLIC_URL" "$WEB_TEST_API_URL" "${WEB_TEST_UMAMI_WEBSITE_ID:-}"
if [[ ${2:-} == --push ]]; then
  docker push "$WANMO_REGISTRY/web:$tag"
  docker push "$WANMO_REGISTRY/web-test:$tag"
fi
