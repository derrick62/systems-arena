#!/bin/bash

# render-deploy.sh
# ----------------
# Pre-deployment helper script for Render setup
# Validates environment and prepares for deployment
#
# Usage: bash render-deploy.sh
# Requires: openssl, git, node 18+

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  LiveCode Arena - Render Deployment Preparation              ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}[1/5] Checking prerequisites...${NC}"

if ! command -v git &> /dev/null; then
    echo -e "${RED}✗ Git not found. Please install Git.${NC}"
    exit 1
fi

if ! command -v node &> /dev/null; then
    echo -e "${RED}✗ Node.js not found. Please install Node.js 18+${NC}"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}✗ Node.js 18+ required, found $(node -v)${NC}"
    exit 1
fi

if ! command -v openssl &> /dev/null; then
    echo -e "${RED}✗ OpenSSL not found. Please install OpenSSL.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ All prerequisites met${NC}"
echo ""

# Verify git repository
echo -e "${YELLOW}[2/5] Verifying Git repository...${NC}"

if ! git status &>/dev/null; then
    echo -e "${RED}✗ Not in a Git repository${NC}"
    exit 1
fi

REMOTE=$(git config --get remote.origin.url)
echo -e "${GREEN}✓ Repository: $REMOTE${NC}"
echo ""

# Verify required files
echo -e "${YELLOW}[3/5] Verifying project structure...${NC}"

REQUIRED_FILES=(
    "backend/package.json"
    "backend/server.js"
    "backend/config/env.js"
    "backend/config/db_versions/working_version/livecode v6.sql"
    "frontend/package.json"
    "frontend/vite.config.js"
    "render.yaml"
)

for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        echo -e "${RED}✗ Missing file: $file${NC}"
        exit 1
    fi
done

echo -e "${GREEN}✓ All required files present${NC}"
echo ""

# Generate secrets
echo -e "${YELLOW}[4/5] Generating deployment secrets...${NC}"

JWT_SECRET=$(openssl rand -hex 32)

cat > /tmp/render-secrets.txt << EOF
# Copy these to GitHub Secrets (Settings → Secrets and variables → Actions)
# Do NOT commit this file

JWT_SECRET=${JWT_SECRET}

# Get these from Render dashboard after creating services:
RENDER_DEPLOY_KEY=<from Render account settings>
RENDER_SERVICE_ID=<from Render backend service details>

# Get these from Vercel dashboard:
VERCEL_TOKEN=<from Vercel account settings>
VERCEL_ORG_ID=<from Vercel team settings>
VERCEL_PROJECT_ID=<from Vercel project settings>

# Get these from Render MySQL after creation:
RENDER_DB_HOST=<from Render MySQL dashboard>
RENDER_DB_USER=root
RENDER_DB_PASSWORD=<from Render MySQL dashboard>
RENDER_DB_NAME=live_code

# Get these from Render Redis after creation:
RENDER_REDIS_HOST=<from Render Redis dashboard>
RENDER_REDIS_PORT=6379
EOF

echo -e "${GREEN}✓ Secrets generated${NC}"
echo -e "  Generated JWT_SECRET: ${JWT_SECRET:0:16}..."
echo -e "  Full secrets saved to: ${YELLOW}/tmp/render-secrets.txt${NC}"
echo ""

# Verify environment files
echo -e "${YELLOW}[5/5] Verifying environment templates...${NC}"

if [ ! -f "backend/.env.production" ]; then
    echo -e "${YELLOW}! Creating backend/.env.production template${NC}"
    cp backend/.env.example backend/.env.production 2>/dev/null || echo "# Production environment" > backend/.env.production
fi

if [ ! -f "frontend/.env.production" ]; then
    echo -e "${YELLOW}! Creating frontend/.env.production template${NC}"
    echo "VITE_API_URL=https://livecode-backend.onrender.com" > frontend/.env.production
    echo "VITE_SOCKET_URL=https://livecode-backend.onrender.com" >> frontend/.env.production
fi

echo -e "${GREEN}✓ Environment templates ready${NC}"
echo ""

# Summary
echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  Deployment Preparation Complete                             ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

echo -e "${YELLOW}Next Steps:${NC}"
echo ""
echo "1. Create Render services:"
echo "   - Go to render.com"
echo "   - Create Web Service for backend"
echo "   - Create MySQL service"
echo "   - Create Redis service"
echo "   - Create Private Service for Piston"
echo ""
echo "2. Add GitHub Secrets:"
echo "   - Copy values from: cat /tmp/render-secrets.txt"
echo "   - GitHub → Settings → Secrets and variables → Actions"
echo "   - Add each secret as listed"
echo ""
echo "3. Set Render environment variables:"
echo "   - Backend service → Environment"
echo "   - Add all variables from backend/.env.production"
echo ""
echo "4. Create Vercel project:"
echo "   - Go to vercel.com"
echo "   - Import this GitHub repository"
echo "   - Set Root Directory: frontend"
echo "   - Set environment variables from frontend/.env.production"
echo ""
echo "5. Configure database:"
echo "   - After MySQL service is running"
echo "   - Execute: npm run deploy:init"
echo "   - This initializes schema and admin user"
echo ""
echo "6. Verify deployment:"
echo "   - Backend: https://livecode-backend.onrender.com/health"
echo "   - Frontend: https://livecode-arena.vercel.app"
echo "   - Check: npm run smoke:production"
echo ""
echo -e "${GREEN}Full documentation: docs/DEPLOYMENT_PRODUCTION.md${NC}"
echo ""
