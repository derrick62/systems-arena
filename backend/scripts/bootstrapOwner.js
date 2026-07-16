#!/usr/bin/env node

const readline = require("readline");
const { Writable } = require("stream");

const parseApiUrl = (argv = process.argv.slice(2)) => {
  const index = argv.indexOf("--api-url");
  const raw = index >= 0 ? argv[index + 1] : process.env.OWNER_BOOTSTRAP_API_URL;
  if (!raw) throw new Error("Provide --api-url or OWNER_BOOTSTRAP_API_URL.");

  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (!local && url.protocol !== "https:") {
    throw new Error("Remote owner bootstrap targets must use HTTPS.");
  }
  if (!local && url.username) throw new Error("API URLs must not contain credentials.");
  return url.origin;
};

const readVisible = (question, input = process.stdin, output = process.stdout) => {
  const rl = readline.createInterface({ input, output });
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close();
    resolve(answer.trim());
  }));
};

const readSecret = (question, input = process.stdin, output = process.stdout) => {
  output.write(question);
  const muted = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const rl = readline.createInterface({ input, output: muted, terminal: true });
  return new Promise((resolve) => rl.question("", (answer) => {
    rl.close();
    output.write("\n");
    resolve(answer);
  }));
};

const postBootstrap = async ({ apiUrl, payload, fetchImpl = fetch }) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetchImpl(`${apiUrl}/api/auth/bootstrap-owner`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.message || `Owner bootstrap failed with HTTP ${response.status}.`);
      error.code = body.error || "OWNER_BOOTSTRAP_FAILED";
      throw error;
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
};

const run = async ({ argv, input = process.stdin, output = process.stdout, fetchImpl = fetch } = {}) => {
  const apiUrl = parseApiUrl(argv || process.argv.slice(2));
  output.write(`\nLiveCode Arena initial owner setup\nTarget: ${apiUrl}\n\n`);

  const username = await readVisible("Username: ", input, output);
  const email = await readVisible("Email: ", input, output);
  const password = await readSecret("Password: ", input, output);
  const confirmation = await readSecret("Confirm password: ", input, output);
  if (password !== confirmation) throw new Error("Passwords do not match.");

  const ownerBootstrapToken = await readSecret("Owner bootstrap token: ", input, output);
  const legal = await readVisible("Type ACCEPT to confirm current legal policies are accepted: ", input, output);
  if (legal !== "ACCEPT") throw new Error("Legal policy acceptance was not confirmed.");
  const confirm = await readVisible(`Type CREATE OWNER to provision the initial owner at ${apiUrl}: `, input, output);
  if (confirm !== "CREATE OWNER") throw new Error("Owner bootstrap cancelled.");

  const response = await postBootstrap({
    apiUrl,
    fetchImpl,
    payload: { username, email, password, ownerBootstrapToken, legalAccepted: true },
  });
  const user = response.data?.user || {};
  output.write(`\nOwner created successfully.\nUsername: ${user.username}\nEmail: ${user.email}\nRole: ${user.admin_role}\n`);
  output.write("Remove OWNER_BOOTSTRAP_TOKEN from the target backend environment and restart/redeploy it.\n");
  return response;
};

if (require.main === module) {
  run().catch((error) => {
    process.stderr.write(`Owner bootstrap failed [${error.code || "ERROR"}]: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = { parseApiUrl, postBootstrap, run };
