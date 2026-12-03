#!/usr/bin/env bash
# Create an isolated worktree + branch for one task, so agents/teammates never edit the same checkout.
# Usage: scripts/lane.sh <name> <task-id>   e.g. scripts/lane.sh dan T3
set -euo pipefail
name="${1:?name}"; task="${2:?task-id}"
branch="$name/$task"
dir="../$(basename "$(pwd)")-$name-$task"
git fetch origin main --quiet || true
git worktree add -b "$branch" "$dir" origin/main 2>/dev/null || git worktree add -b "$branch" "$dir" main
cp -n .env.local "$dir/" 2>/dev/null || true
echo "Lane ready: $dir (branch $branch)"
echo "Next: cd $dir && npm install && claude"
