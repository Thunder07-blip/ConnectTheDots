#!/usr/bin/env node
/**
 * One command to run ConnectTheDots AI:   npm run dev
 *
 * Sets up everything on first run (npm packages, .env, Python virtualenv + requirements) and then runs the
 * FastAPI orchestrator and the Next.js app together. Uses only Node built-ins, so it works on a fresh clone.
 *
 *   npm run dev            development (hot reload on both sides)
 *   npm start              production build + serve
 *   npm run setup          install everything, run nothing
 *   npm run api            backend only
 *   npm test               backend tests + engine tests + type-check
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const MODE = args.has("--prod") ? "prod" : args.has("--setup-only") ? "setup" : args.has("--api-only") ? "api" : args.has("--test") ? "test" : "dev";
const WIN = process.platform === "win32";
const VENV = join(ROOT, ".venv");
const VPY = WIN ? join(VENV, "Scripts", "python.exe") : join(VENV, "bin", "python");
const NPM = WIN ? "npm.cmd" : "npm";

const c = (n) => (s) => (process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s);
const bold = c(1), dim = c(2), green = c(32), cyan = c(36), magenta = c(35), yellow = c(33), red = c(31);
const log = (msg) => console.log(`${magenta("◆")} ${msg}`);
const fail = (msg) => { console.error(`${red("✖")} ${msg}`); process.exit(1); };

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { cwd: ROOT, stdio: "inherit", shell: WIN, ...opts });
  if (r.status !== 0) fail(`Command failed: ${cmd} ${argv.join(" ")}`);
}
const has = (cmd, argv = ["--version"]) => spawnSync(cmd, argv, { stdio: "ignore", shell: WIN }).status === 0;
const pyVersion = (py) => {
  const r = spawnSync(py, ["-c", "import sys;print(f'{sys.version_info[0]}.{sys.version_info[1]}')"], { encoding: "utf8", shell: WIN });
  return r.status === 0 ? r.stdout.trim() : null;
};

// ------------------------------------------------------------------------------------------------ setup
function ensureNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 18 || (major === 18 && minor < 18)) fail(`Node.js 18.18+ is required (found ${process.versions.node}).`);
  const stamp = join(ROOT, "node_modules", ".ctd-lock");
  const lock = existsSync(join(ROOT, "package-lock.json")) ? readFileSync(join(ROOT, "package-lock.json")) : readFileSync(join(ROOT, "package.json"));
  const hash = createHash("sha1").update(lock).digest("hex");
  if (existsSync(join(ROOT, "node_modules", "next")) && existsSync(stamp) && readFileSync(stamp, "utf8") === hash) return;
  log("Installing npm packages…");
  run(NPM, ["install", "--no-audit", "--no-fund", "--loglevel=error"]);
  writeFileSync(stamp, hash);
}

function ensureEnv() {
  if (existsSync(join(ROOT, ".env"))) return;
  copyFileSync(join(ROOT, ".env.example"), join(ROOT, ".env"));
  log(`Created ${bold(".env")} from .env.example. ${dim("Add GEMINI_API_KEY there for live lessons (optional).")}`);
}

function ensurePython() {
  const req = join(ROOT, "backend", "requirements.txt");
  const hash = createHash("sha1").update(readFileSync(req)).digest("hex");
  const stamp = join(VENV, ".ctd-req");
  if (existsSync(VPY) && existsSync(stamp) && readFileSync(stamp, "utf8") === hash) return;

  const uv = has("uv");
  if (!existsSync(VPY)) {
    log("Creating Python virtualenv (.venv)…");
    if (uv) {
      run("uv", ["venv", VENV, "--python", "3.12", "--quiet"]);
    } else {
      // Prefer versions with wheels for every dependency; very new Pythons can lack pydantic-core wheels.
      const candidates = WIN ? ["py -3.12", "py -3.13", "py -3.11", "python"] : ["python3.12", "python3.13", "python3.11", "python3.10", "python3.14", "python3", "python"];
      let py = null;
      for (const cand of candidates) {
        const [cmd, ...rest] = cand.split(" ");
        const v = rest.length ? null : pyVersion(cmd);
        if (rest.length ? has(cmd, [...rest, "--version"]) : v && Number(v.split(".")[0]) === 3 && Number(v.split(".")[1]) >= 10) { py = cand; break; }
      }
      if (!py) fail("Python 3.10+ is required. Install it from https://python.org (or install uv: https://docs.astral.sh/uv/).");
      const [cmd, ...rest] = py.split(" ");
      run(cmd, [...rest, "-m", "venv", VENV]);
    }
  }
  log("Installing Python requirements…");
  if (uv) run("uv", ["pip", "install", "--quiet", "--python", VPY, "-r", req]);
  else {
    run(VPY, ["-m", "pip", "install", "--quiet", "--upgrade", "pip"]);
    run(VPY, ["-m", "pip", "install", "--quiet", "-r", req]);
  }
  writeFileSync(stamp, hash);
}

// ------------------------------------------------------------------------------------------------ run
function freePort(start) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(freePort(start + 1)));
    s.once("listening", () => s.close(() => resolve(start)));
    s.listen(start, "127.0.0.1");
  });
}

const children = [];
function start(name, color, cmd, argv, env = {}) {
  const p = spawn(cmd, argv, { cwd: ROOT, env: { ...process.env, ...env, FORCE_COLOR: "1" }, shell: WIN });
  const tag = color(name.padEnd(4));
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) if (l.trim()) out.write(`${tag} ${dim("│")} ${l}\n`);
    });
  };
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on("exit", (code) => {
    if (!shuttingDown) { console.log(`${tag} exited with code ${code}`); shutdown(code ?? 1); }
  });
  children.push(p);
  return p;
}

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const p of children) { try { WIN ? spawnSync("taskkill", ["/pid", String(p.pid), "/T", "/F"]) : p.kill("SIGTERM"); } catch { /* gone */ } }
  setTimeout(() => process.exit(code), 400);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

async function waitFor(url, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}

async function main() {
  console.log(`\n${bold("ConnectTheDots AI")} ${dim("· personalized ML tutor")}\n`);
  ensureNode();
  ensureEnv();
  ensurePython();

  if (MODE === "setup") { log(green("Setup complete. Run: npm run dev")); return; }
  if (MODE === "test") {
    run(VPY, ["-m", "pytest", "-q"], { env: { ...process.env, GRAPH_JSON: join(ROOT, "graph", "graph.json"), LLM_PROVIDER: "fake" } });
    run(NPM, ["exec", "--", "tsc", "--noEmit"]);
    log(green("All checks passed."));
    return;
  }

  const apiPort = await freePort(Number(process.env.API_PORT || 8000));
  const webPort = await freePort(Number(process.env.PORT || 3000));
  const backendUrl = `http://127.0.0.1:${apiPort}`;
  const uvArgs = ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(apiPort), "--log-level", "warning"];
  if (MODE === "dev") uvArgs.push("--reload", "--reload-dir", "backend", "--reload-dir", "graph_engine");
  const cors = `http://localhost:${webPort},http://127.0.0.1:${webPort}`;
  start("api", cyan, VPY, uvArgs, { CTD_CORS_ORIGINS: cors, PYTHONUNBUFFERED: "1" });

  const health = await waitFor(`${backendUrl}/health`);
  if (!health) fail("The backend did not start. See the api log above.");
  const llm = health.llm === "gemini" ? green(`Gemini (${health.models?.strong})`) : yellow("offline generator (add GEMINI_API_KEY to .env for live lessons)");
  log(`Orchestrator ready on ${backendUrl} · ${health.concepts} concepts · ${health.chunks} reference chunks · LLM: ${llm}`);
  if (MODE === "api") return;

  const nextBin = join(ROOT, "node_modules", "next", "dist", "bin", "next");
  if (MODE === "prod") {
    log("Building the web app for production…");
    run(process.execPath, [nextBin, "build"], { env: { ...process.env, BACKEND_URL: backendUrl } });
    start("web", magenta, process.execPath, [nextBin, "start", "--port", String(webPort)], { BACKEND_URL: backendUrl });
  } else {
    start("web", magenta, process.execPath, [nextBin, "dev", "--port", String(webPort)], { BACKEND_URL: backendUrl });
  }
  const up = await waitFor(`http://127.0.0.1:${webPort}/api/health`, 120000);
  if (up) {
    console.log(`\n  ${green("●")} ${bold("Open")} ${cyan(`http://localhost:${webPort}`)}   ${dim("(Ctrl+C to stop)")}\n`);
  }
}

main().catch((e) => fail(e?.stack || String(e)));
