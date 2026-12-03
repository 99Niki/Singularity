import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

// Use a temporary loopback port without disturbing an existing dev server.
const port = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close((error) => error ? reject(error) : resolve(port));
  });
});
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [
  fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url)),
  "start", "--hostname", "127.0.0.1", "--port", String(port),
], {
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  env: {
    ...process.env,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    // Empty values override local dotenv files. Smoke checks must never use keys.
    GEMINI_API_KEY: "",
    GEOAPIFY_API_KEY: "",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
let spawnError;
let interrupted = false;
const closed = new Promise((resolve) => server.once("close", resolve));
server.on("error", (error) => { spawnError = error; });
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", (chunk) => { output = `${output}${chunk}`.slice(-4000); });
}
function interrupt() {
  interrupted = true;
  server.kill("SIGTERM");
}
process.once("SIGINT", interrupt);
process.once("SIGTERM", interrupt);

try {
  const deadline = Date.now() + 30_000;
  let homepage;
  while (Date.now() < deadline) {
    if (interrupted) throw new Error("Smoke check interrupted.");
    if (spawnError) throw spawnError;
    if (server.exitCode !== null || server.signalCode !== null) throw new Error("Production server exited before becoming ready.");
    try {
      homepage = await fetch(base, { signal: AbortSignal.timeout(2000) });
      break;
    } catch { await delay(100); }
  }
  assert.ok(homepage, "Production homepage did not become reachable within 30 seconds.");
  assert.equal(homepage.status, 200, "Production homepage must return HTTP 200.");
  const html = await homepage.text();
  assert.match(html, /id="trip-request"/, "Homepage must render the trip composer.");
  assert.match(html, /Start planning/, "Homepage must render its planning action.");
  console.log("PASS: production homepage renders the trip composer.");

  const endpoints = [
    ["POST", "/api/destinations"],
    ["POST", "/api/plans"],
    ["GET", "/api/plans/smoke-plan"],
    ["POST", "/api/plans/smoke-plan/routes"],
    ["POST", "/api/plans/smoke-plan/places"],
  ];
  for (const [method, path] of endpoints) {
    if (interrupted) throw new Error("Smoke check interrupted.");
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Origin: base },
      ...(method === "POST" ? { body: "{}" } : {}),
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(response.status, 503, `${method} ${path} must remain disabled in production.`);
    assert.equal(response.headers.get("cache-control"), "no-store", `${path} must not cache errors.`);
    const result = await response.json();
    assert.match(result.error ?? "", /local-development only/, `${path} must reject production, not fail on missing keys.`);
    console.log(`PASS: ${method} ${path} rejects production access.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Smoke check failed.");
  if (output) console.error(output);
  process.exitCode = 1;
} finally {
  process.removeListener("SIGINT", interrupt);
  process.removeListener("SIGTERM", interrupt);
  if (server.exitCode === null && server.signalCode === null) server.kill("SIGTERM");
  const forceStop = setTimeout(() => server.kill("SIGKILL"), 5000);
  forceStop.unref();
  await closed;
  clearTimeout(forceStop);
}
