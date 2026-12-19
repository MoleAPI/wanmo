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

dev=$(bash "$script" version)
[[ $dev == *"web:dev-${sha:0:7}"* && $dev == *"web-test:dev-${sha:0:7}"* && $dev != *push* ]]
[[ $dev == *"revision=$sha"* && $dev == *"NEXT_PUBLIC_URL=$WEB_TEST_PUBLIC_URL"* ]]
release=$(bash "$script" v1.2.3 --push)
[[ $release == *"push $WANMO_REGISTRY/web:v1.2.3"* && $release == *"push $WANMO_REGISTRY/web-test:v1.2.3"* ]]
if WEB_TEST_API_URL= bash "$script" HEAD 2>/dev/null; then exit 1; fi
