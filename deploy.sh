#!/usr/bin/env bash
#
# deploy.sh — One-command deploy for Palmschool.
#
# Usage:
#   ./deploy.sh            # build + deploy everything (rules, functions, hosting)
#   ./deploy.sh functions   # deploy ONLY Cloud Functions (server-side fixes)
#   ./deploy.sh hosting     # deploy ONLY the website/UI
#   ./deploy.sh rules       # deploy ONLY Firestore rules
#
# This script is safe to re-run: it installs missing deps, checks you're
# logged in, builds, then deploys.
set -euo pipefail
cd "$(dirname "$0")"

BANNER="=============================================="
echo ""
echo "$BANNER"
echo "  Palmschool deploy helper"
echo "  Project: seventh-abacus-468813-r4"
echo "$BANNER"

# --- 1. Check Node + Firebase CLI -------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "❌ Node.js is not installed. Install it from https://nodejs.org then re-run."
  exit 1
fi

if ! command -v firebase >/dev/null 2>&1; then
  echo "📦 Installing Firebase CLI (one-time)..."
  npm install -g firebase-tools
fi

# --- 2. Install dependencies if missing --------------------------------------
if [ ! -d node_modules ]; then
  echo "📦 Installing app dependencies..."
  npm install
fi

if [ ! -d functions/node_modules ]; then
  echo "📦 Installing functions dependencies..."
  (cd functions && npm install)
fi

# --- 3. Log in if needed ------------------------------------------------------
echo "🔑 Checking Firebase login..."
firebase projects:list >/dev/null 2>&1 || {
  echo "Please log in to Firebase when the browser opens."
  firebase login
}

# --- 4. Deploy ----------------------------------------------------------------
TARGET="${1:-}"

case "$TARGET" in
  functions)
    echo "🚀 Deploying Cloud Functions only..."
    firebase deploy --only functions
    ;;
  hosting)
    echo "🏗️  Building app..."
    npm run build
    echo "🚀 Deploying hosting only..."
    firebase deploy --only hosting
    ;;
  rules)
    echo "🚀 Deploying Firestore rules only..."
    firebase deploy --only firestore:rules
    ;;
  *)
    echo "🏗️  Building app..."
    npm run build
    echo "🚀 Deploying everything (rules + functions + hosting)..."
    firebase deploy
    ;;
esac

echo ""
echo "✅ Done! Your live site: https://seventh-abacus-468813-r4.web.app"
echo "   Check the deploy output above for the exact URL(s)."
