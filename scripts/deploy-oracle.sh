#!/usr/bin/env bash
set -euo pipefail

# One-shot setup script for VanphongAI on Ubuntu 22.04/24.04 (Oracle Cloud Always Free ARM64 / x86_64)
APP_DIR="${APP_DIR:-$HOME/VanphongAI}"
REPO_URL="${REPO_URL:-https://github.com/quybc/VanphongAI.git}"

echo "=== [1/5] Installing Node.js 22, Git, Chromium, PM2, and UFW ==="
sudo apt-get update -y
sudo apt-get install -y curl git ca-certificates gnupg ufw

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d 'v')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

# Chromium for color-card PNG rendering on Ubuntu ARM64/x64
sudo apt-get install -y chromium-browser || sudo apt-get install -y chromium || true

if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

echo "=== [2/5] Cloning / Updating VanphongAI ==="
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git pull --ff-only origin main
else
  git clone "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi

echo "=== [3/5] Installing dependencies & building Next.js ==="
npm ci --no-audit --no-fund
npm run build

echo "=== [4/5] Opening firewall ports 80, 443, 4310 ==="
sudo ufw allow 22/tcp || true
sudo ufw allow 80/tcp || true
sudo ufw allow 443/tcp || true
sudo ufw allow 4310/tcp || true

echo "=== [5/5] Starting VanphongAI 24/7 with PM2 ==="
pm2 delete vanphong-ai >/dev/null 2>&1 || true
OFFICE_LANG=vi PORT=4310 pm2 start bin/cli.mjs --name vanphong-ai -- start
pm2 save
pm2 startup systemd -u "$USER" --hp "$HOME" || true

echo ""
echo "============================================================"
echo " VanphongAI is running 24/7 on port 4310!"
echo " Check status : pm2 status"
echo " View logs    : pm2 logs vanphong-ai"
echo " Health check : curl http://127.0.0.1:4310/health"
echo "============================================================"
