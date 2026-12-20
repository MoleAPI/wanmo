#!/usr/bin/env bash
set -euo pipefail

script=$(realpath "$(dirname "$0")/build-image.sh")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git init -q
echo clean > source
git add source
git -c user.name=test -c user.email=test@example.com commit -qm baseline
git tag v1.2.3
git branch version
sha=$(git rev-parse HEAD)
echo dirty > source

# Replace Docker for both builds and pushes, including the release-tag case.
docker() {
  if [[ $1 == build ]]; then
    [[ $(tar -xOf - source) == clean ]] || return 1
  fi
  echo "$@"
}
export -f docker
export WANMO_REGISTRY=registry.example.com
export WEB_PROD_PUBLIC_URL=https://example.com WEB_PROD_API_URL=https://api.example.com
export WEB_TEST_PUBLIC_URL=https://staging.example.com WEB_TEST_API_URL=https://api.staging.example.com

unset WEB_PROD_UMAMI_WEBSITE_ID WEB_TEST_UMAMI_WEBSITE_ID
dev=$(bash "$script" version)
[[ $dev == *"web:dev-${sha:0:7}"* && $dev == *"web-test:dev-${sha:0:7}"* && $dev != *push* ]]
[[ $dev == *"revision=$sha"* && $dev == *"NEXT_PUBLIC_URL=$WEB_TEST_PUBLIC_URL"* ]]
[[ $dev != *UMAMI* ]]
# Only the selected image gets analytics, even if the shell has a global ID.
builds=$(NEXT_PUBLIC_UMAMI_WEBSITE_ID=ignored WEB_TEST_UMAMI_WEBSITE_ID=fixture WEB_TEST_PUBLIC_URL="$WEB_TEST_PUBLIC_URL:8443/" bash "$script" HEAD)
[[ ${builds%%$'\n'*} != *UMAMI* && $builds != *ignored* ]]
[[ $builds == *"NEXT_PUBLIC_UMAMI_SCRIPT_URL=/t/s.js "* && $builds == *"NEXT_PUBLIC_UMAMI_WEBSITE_ID=fixture "* ]]
[[ $builds == *"NEXT_PUBLIC_UMAMI_HOST_URL=$WEB_TEST_PUBLIC_URL:8443/t "* && $builds == *"NEXT_PUBLIC_UMAMI_DOMAINS=${WEB_TEST_PUBLIC_URL#*://} "* ]]
builds=$(WEB_PROD_UMAMI_WEBSITE_ID=fixture bash "$script" HEAD)
[[ ${builds%%$'\n'*} == *"NEXT_PUBLIC_UMAMI_WEBSITE_ID=fixture "* && ${builds#*$'\n'} != *UMAMI* ]]

release=$(bash "$script" v1.2.3 --push)
[[ $release == *"push $WANMO_REGISTRY/web:v1.2.3"* && $release == *"push $WANMO_REGISTRY/web-test:v1.2.3"* ]]
if WEB_TEST_API_URL= bash "$script" HEAD 2>/dev/null; then exit 1; fi

# Optional smoke check: pass the two running home page URLs, enabled first.
if (( $# )); then
  [[ $# == 2 ]] || exit 2
  enabled=$(curl -fsSL --max-time 30 "$1")
  disabled=$(curl -fsSL --max-time 30 "$2")
  [[ $enabled == *"<html"* && $enabled == *"/t/s.js"* ]]
  [[ $disabled == *"<html"* && $disabled != *"/t/s.js"* ]]
fi
