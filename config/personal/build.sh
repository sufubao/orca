#!/bin/bash
set -euo pipefail
umask 077
cd -P "$(dirname "$0")/../.."
test "$PWD" = "$LAB/orca"
test "$ORCA_FORK_BUILD" = 1
test "$(node -p 'require("./package.json").version')" = "1.4.313"
test "$(git remote get-url --push origin)" = DISABLED
test "$(git remote get-url --push upstream)" = DISABLED
node config/scripts/typecheck/project-execution/run-typecheck-projects-in-parallel.mjs --bun-concurrency=1 --bun-threads=2
echo PASS-typecheck
node config/scripts/cli-build/build-cli.mjs
node config/scripts/cli-build/verify-cli-bin.mjs --fix-executable --fix-package-json
node config/scripts/desktop-build/execution/run-electron-vite-build.mjs
node config/scripts/development/web-client/project-renderer-web-client.mjs
node config/scripts/web-build/execution/verify-web-build.mjs
test ! -e out/mobile-web && /bin/cp -cR "$LAB/source/out/mobile-web" out/mobile-web
node -e 'require("./config/scripts/desktop-distribution/runtime-verification/verify-packaged-mobile-web-bundle.cjs").assertMobileWebBundleBuilt("out/mobile-web")'
echo PASS-build
