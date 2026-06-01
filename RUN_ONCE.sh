#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  npm install
fi
npm run test:v191-clean-suite
npm run build
npm run dev
