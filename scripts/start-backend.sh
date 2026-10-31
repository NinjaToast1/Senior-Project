#!/usr/bin/env bash
# Starts the FastAPI backend with auto-reload.
set -e
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ ! -f "$root/.venv/bin/activate" ]; then
    echo "No venv found at '$root/.venv'. Create one first:"
    echo "  python -m venv .venv"
    echo "  source .venv/bin/activate"
    echo "  pip install -r backend/requirements.txt"
    exit 1
fi

source "$root/.venv/bin/activate"
cd "$root/backend"
uvicorn main:app --reload
