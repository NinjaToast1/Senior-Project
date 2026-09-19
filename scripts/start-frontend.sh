#!/usr/bin/env bash
# Starts the Vite dev server for the frontend.
set -e
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root/frontend"

if [ ! -d "node_modules" ]; then
    echo "No node_modules found. Installing dependencies first..."
    npm install
fi

npm run dev
