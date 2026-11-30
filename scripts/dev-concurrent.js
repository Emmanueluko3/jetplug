#!/usr/bin/env node
/**
 * JetPlug Concurrent Multi-Service Dev Runner
 * Runs selected workspace services concurrently with colored, prefixed logs.
 */
const { spawn } = require("child_process");

const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  yellow: "\x1b[33m",
  green: "\x1b[32m",
  red: "\x1b[31m",
};

const serviceDefs = {
  api: {
    name: "api",
    color: colors.cyan,
    cmd: "npm",
    args: ["--workspace", "@jetplug/api", "run", "dev"],
  },
  web: {
    name: "web",
    color: colors.magenta,
    cmd: "npm",
    args: ["--workspace", "@jetplug/web", "run", "dev"],
  },
  mobile: {
    name: "mobile",
    color: colors.yellow,
    cmd: "npm",
    args: ["--workspace", "@jetplug/mobile", "run", "dev"],
  },
};

const targetArgs = process.argv.slice(2);
const selectedKeys = targetArgs.length > 0 ? targetArgs : ["api", "web"];
const services = selectedKeys
  .map((key) => serviceDefs[key])
  .filter(Boolean);

console.log(
  `${colors.bold}${colors.green}⚡ JetPlug Multi-Service Dev Environment${colors.reset}`
);
console.log(
  `Starting concurrent services: ${services
    .map((s) => `${s.color}${s.name}${colors.reset}`)
    .join(", ")}\n`
);

const children = [];

function prefixStream(stream, label, color) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop(); // keep last incomplete line
    for (const line of lines) {
      if (line.trim().length > 0) {
        process.stdout.write(
          `${color}[${label}]${colors.reset} ${line}\n`
        );
      }
    }
  });
}

for (const svc of services) {
  const child = spawn(svc.cmd, svc.args, {
    stdio: ["inherit", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "1" },
  });

  prefixStream(child.stdout, svc.name, svc.color);
  prefixStream(child.stderr, svc.name, svc.color);

  child.on("error", (err) => {
    console.error(
      `${svc.color}[${svc.name}]${colors.reset} ${colors.red}Failed to start: ${err.message}${colors.reset}`
    );
  });

  child.on("exit", (code, signal) => {
    const exitMsg = signal ? `killed with signal ${signal}` : `exited with code ${code}`;
    console.log(
      `${svc.color}[${svc.name}]${colors.reset} Process ${exitMsg}`
    );
  });

  children.push(child);
}

function cleanExit() {
  console.log(`\n${colors.yellow}Shutting down JetPlug services...${colors.reset}`);
  for (const child of children) {
    try {
      child.kill("SIGTERM");
    } catch {}
  }
  setTimeout(() => process.exit(0), 1000);
}

process.on("SIGINT", cleanExit);
process.on("SIGTERM", cleanExit);
