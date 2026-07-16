#!/usr/bin/env node

/**
 * preDeploymentChecklist.js
 * -------------------------
 * Automated checklist runner for deployment preparation
 * Validates all prerequisites before deployment
 *
 * Usage: node scripts/preDeploymentChecklist.js
 * Exit code: 0 if all checks pass, 1 if any fail
 */

const fs = require('fs');
const path = require('path');

const logger = require('../config/logger');

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
};

const check = (condition, message) => {
  if (condition) {
    console.log(`${colors.green}✓${colors.reset} ${message}`);
    return true;
  } else {
    console.log(`${colors.red}✗${colors.reset} ${message}`);
    return false;
  }
};

const info = (message) => {
  console.log(`${colors.blue}ℹ${colors.reset} ${message}`);
};

const warn = (message) => {
  console.log(`${colors.yellow}⚠${colors.reset} ${message}`);
};

const section = (title) => {
  console.log('');
  console.log(`${colors.blue}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}`);
  console.log(`${colors.blue}${title}${colors.reset}`);
  console.log(`${colors.blue}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}`);
};

const run = async () => {
  let checksPassed = 0;
  let checksFailed = 0;

  console.log('');
  console.log(`${colors.blue}╔════════════════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.blue}║  LiveCode Arena - Pre-Deployment Checklist        ║${colors.reset}`);
  console.log(`${colors.blue}╚════════════════════════════════════════════════════╝${colors.reset}`);

  // Section 1: Environment
  section('1. Environment Setup');

  if (check(process.env.NODE_ENV === 'production', 'NODE_ENV is production')) {
    checksPassed++;
  } else {
    checksFailed++;
    warn('NODE_ENV should be "production" for this check');
  }

  if (check(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32, 'JWT_SECRET set and >= 32 chars')) {
    checksPassed++;
  } else {
    checksFailed++;
  }

  if (check(process.env.FRONTEND_URL, 'FRONTEND_URL configured')) {
    checksPassed++;
  } else {
    checksFailed++;
  }

  if (check(process.env.DATABASE_HOST, 'DATABASE_HOST configured')) {
    checksPassed++;
  } else {
    checksFailed++;
  }

  // Section 2: Project Files
  section('2. Project Files');

  const requiredFiles = [
    { path: 'backend/package.json', desc: 'Backend package.json' },
    { path: 'backend/server.js', desc: 'Server entry point' },
    { path: 'backend/Dockerfile', desc: 'Docker build file' },
    { path: 'backend/.env.production', desc: 'Production env template' },
    { path: 'frontend/package.json', desc: 'Frontend package.json' },
    { path: 'frontend/vite.config.js', desc: 'Vite config' },
    { path: 'frontend/.env.production', desc: 'Frontend production env' },
    { path: '.github/workflows/deploy-backend.yml', desc: 'Backend CI/CD' },
    { path: '.github/workflows/deploy-frontend.yml', desc: 'Frontend CI/CD' },
    { path: 'render.yaml', desc: 'Render infrastructure config' },
    { path: 'docs/DEPLOYMENT_PRODUCTION.md', desc: 'Deployment guide' },
  ];

  requiredFiles.forEach(({ path: filePath, desc }) => {
    const exists = fs.existsSync(filePath);
    if (check(exists, `${desc} present`)) {
      checksPassed++;
    } else {
      checksFailed++;
    }
  });

  // Section 3: Dependencies
  section('3. Dependencies');

  try {
    require.main.module.require('../package.json');
    if (check(true, 'backend/package.json is valid JSON')) {
      checksPassed++;
    }
  } catch {
    if (check(false, 'backend/package.json is valid JSON')) {
      checksFailed++;
    }
  }

  // Section 4: Database
  section('4. Database Setup');

  const schemaPath = path.join(
    __dirname,
    '../config/db_versions/working_version/livecode v6.sql'
  );

  if (check(fs.existsSync(schemaPath), 'Database schema file exists')) {
    checksPassed++;

    try {
      const schemaContent = fs.readFileSync(schemaPath, 'utf8');
      const tableCount = (schemaContent.match(/CREATE TABLE/gi) || []).length;

      if (check(tableCount > 0, `Schema contains ${tableCount} table definitions`)) {
        checksPassed++;
      } else {
        checksFailed++;
      }
    } catch (error) {
      checksFailed++;
      warn(`Could not read schema file: ${error.message}`);
    }
  } else {
    checksFailed++;
  }

  // Section 5: Scripts
  section('5. Deployment Scripts');

  const deploymentScripts = [
    { path: 'backend/scripts/deploymentInit.js', desc: 'Deployment initialization' },
    { path: 'backend/scripts/pistonSetup.js', desc: 'Piston validation' },
    { path: 'render-deploy.sh', desc: 'Deployment helper script' },
  ];

  deploymentScripts.forEach(({ path: scriptPath, desc }) => {
    const exists = fs.existsSync(scriptPath);
    if (check(exists, `${desc} script present`)) {
      checksPassed++;
    } else {
      checksFailed++;
    }
  });

  // Section 6: Git Status
  section('6. Git Repository');

  try {
    const { execSync } = require('child_process');

    try {
      const status = execSync('git status --porcelain', { encoding: 'utf8' });

      if (check(status.length === 0 || status.trim() === '', 'Git working directory clean')) {
        checksPassed++;
      } else {
        checksFailed++;
        warn('Uncommitted changes detected. Commit before deploying.');
      }
    } catch {
      warn('Could not check git status');
    }

    try {
      const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
      if (check(branch === 'main' || branch === 'production', `On main/production branch (${branch})`)) {
        checksPassed++;
      } else {
        checksFailed++;
        warn(`Currently on "${branch}" branch. Deploy from main or production.`);
      }
    } catch {
      warn('Could not check current branch');
    }
  } catch (error) {
    warn(`Git check skipped: ${error.message}`);
  }

  // Summary
  section('Summary');

  const total = checksPassed + checksFailed;
  const percentage = total > 0 ? Math.round((checksPassed / total) * 100) : 0;

  console.log(`${colors.green}Passed: ${checksPassed}${colors.reset}`);
  console.log(`${colors.red}Failed: ${checksFailed}${colors.reset}`);
  console.log(`${colors.blue}Coverage: ${percentage}%${colors.reset}`);

  console.log('');

  if (checksFailed === 0) {
    console.log(
      `${colors.green}✓ All checks passed! Ready for deployment.${colors.reset}`
    );
    console.log('');
    console.log('Next steps:');
    console.log('1. Create services on Render (backend, MySQL, Redis, Piston)');
    console.log('2. Configure GitHub Secrets with deployment credentials');
    console.log('3. Set environment variables on Render');
    console.log('4. git push origin main  # Triggers CI/CD');
    console.log('5. Monitor deployment at: https://github.com/derrick62/livecode-arena_/actions');
    console.log('');
    process.exit(0);
  } else {
    console.log(
      `${colors.red}✗ Some checks failed. Fix issues before deploying.${colors.reset}`
    );
    console.log('');
    console.log('See docs/DEPLOYMENT_PRODUCTION.md for detailed setup instructions.');
    console.log('');
    process.exit(1);
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error(`${colors.red}Error:${colors.reset}`, error.message);
    process.exit(1);
  });
}

module.exports = { run };
