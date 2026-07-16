#!/usr/bin/env node

/**
 * Browser-level production smoke test for the hosted frontend.
 *
 * Public checks always run. Authenticated checks run when
 * FRONTEND_SMOKE_EMAIL and FRONTEND_SMOKE_PASSWORD are provided.
 */

const fs = require("fs");
const path = require("path");

let chromium;
try {
  ({ chromium } = require("@playwright/test"));
} catch (error) {
  console.error("Frontend smoke requires @playwright/test.");
  console.error("Install it with: npm install --save-dev @playwright/test");
  console.error("Then install a browser with: npx playwright install chromium");
  process.exit(1);
}

const config = {
  baseUrl: (process.env.FRONTEND_SMOKE_URL || "http://localhost:3000").replace(/\/+$/, ""),
  email: process.env.FRONTEND_SMOKE_EMAIL || "",
  password: process.env.FRONTEND_SMOKE_PASSWORD || "",
  expectAdmin: process.env.FRONTEND_SMOKE_EXPECT_ADMIN === "true",
  practicePath: process.env.FRONTEND_SMOKE_PRACTICE_PATH || "/practice",
  timeoutMs: Number(process.env.FRONTEND_SMOKE_TIMEOUT_MS || 30000),
  artifactDir:
    process.env.FRONTEND_SMOKE_ARTIFACT_DIR ||
    path.join(__dirname, "..", "smoke-artifacts"),
};

const publicRoutes = [
  {
    name: "login",
    path: "/login",
    selectors: [
      'input[name="username"]',
      'input[name="password"]',
      'button[type="submit"]',
      'a[href="/signup"]',
    ],
  },
  {
    name: "signup",
    path: "/signup",
    selectors: [
      'input[name="username"]',
      'input[name="email"]',
      'input[name="password"]',
      'button[type="submit"]',
      'a[href="/login"]',
    ],
  },
  {
    name: "forgot password",
    path: "/forgot-password",
    selectors: ['input[type="email"], input[name="email"]', 'button[type="submit"]'],
  },
];

const authenticatedRoutes = [
  { name: "dashboard", path: "/dashboard" },
  { name: "practice", path: config.practicePath },
  { name: "lobby", path: "/lobby" },
  { name: "profile", path: "/profile" },
];

if (config.expectAdmin) {
  authenticatedRoutes.push({ name: "admin dashboard", path: "/admin" });
  authenticatedRoutes.push({ name: "admin operations", path: "/admin/operations" });
}

function log(message) {
  console.log(`[frontend-smoke] ${message}`);
}

function absoluteUrl(routePath) {
  return `${config.baseUrl}${routePath.startsWith("/") ? routePath : `/${routePath}`}`;
}

async function waitForStablePage(page) {
  await page.waitForLoadState("domcontentloaded", { timeout: config.timeoutMs });
  await page.waitForTimeout(500);
}

async function assertVisible(page, selector, routeName) {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible", timeout: config.timeoutMs });
  const box = await locator.boundingBox();
  if (!box || box.width <= 0 || box.height <= 0) {
    throw new Error(`${routeName} selector is not visibly rendered: ${selector}`);
  }
}

async function assertAppNotBlank(page, routeName) {
  const bodyText = (await page.locator("body").innerText({ timeout: config.timeoutMs })).trim();
  if (bodyText.length < 8) {
    throw new Error(`${routeName} rendered a nearly blank page`);
  }

  const rootBox = await page.locator("#root").boundingBox({ timeout: config.timeoutMs });
  if (!rootBox || rootBox.width < 100 || rootBox.height < 100) {
    throw new Error(`${routeName} root container did not render usable dimensions`);
  }
}

async function visit(page, route) {
  log(`checking ${route.name} at ${route.path}`);
  await page.goto(absoluteUrl(route.path), {
    waitUntil: "domcontentloaded",
    timeout: config.timeoutMs,
  });
  await waitForStablePage(page);
  await assertAppNotBlank(page, route.name);

  for (const selector of route.selectors || []) {
    await assertVisible(page, selector, route.name);
  }
}

async function login(page) {
  log("logging in with smoke credentials");
  await page.goto(absoluteUrl("/login"), {
    waitUntil: "domcontentloaded",
    timeout: config.timeoutMs,
  });
  await assertVisible(page, 'input[name="username"]', "login");
  await page.fill('input[name="username"]', config.email);
  await page.fill('input[name="password"]', config.password);

  await Promise.all([
    page.waitForURL(/\/(dashboard|admin)(\/)?$/, { timeout: config.timeoutMs }),
    page.click('button[type="submit"]'),
  ]);

  await waitForStablePage(page);
  const url = page.url();
  if (config.expectAdmin && !url.includes("/admin")) {
    throw new Error(`expected admin smoke user to land on /admin, landed on ${url}`);
  }
  if (!config.expectAdmin && !url.includes("/dashboard")) {
    throw new Error(`expected smoke user to land on /dashboard, landed on ${url}`);
  }
}

async function checkConsole(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`console error: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    errors.push(`page error: ${error.message}`);
  });
}

async function runViewport(browser, viewportName, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  await checkConsole(page, errors);

  try {
    for (const route of publicRoutes) {
      await visit(page, route);
    }

    if (config.email && config.password) {
      await login(page);
      for (const route of authenticatedRoutes) {
        await visit(page, route);
      }
    } else {
      log("skipping authenticated routes because FRONTEND_SMOKE_EMAIL/PASSWORD are not set");
    }

    if (errors.length > 0) {
      throw new Error(errors.join("\n"));
    }
  } catch (error) {
    fs.mkdirSync(config.artifactDir, { recursive: true });
    const screenshotPath = path.join(config.artifactDir, `${viewportName}-failure.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true });
    error.message = `${error.message}\nFailure screenshot: ${screenshotPath}`;
    throw error;
  } finally {
    await context.close();
  }
}

async function main() {
  log(`target: ${config.baseUrl}`);
  const browser = await chromium.launch({ headless: true });

  try {
    await runViewport(browser, "desktop", { width: 1440, height: 900 });
    await runViewport(browser, "mobile", { width: 390, height: 844 });
    log("production frontend smoke passed");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
