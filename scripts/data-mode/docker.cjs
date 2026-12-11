"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { PROJECT, invariant } = require("./targets.cjs");
const { releaseContext } = require("./vps-release.cjs");

const normalize = file => process.platform === "win32" ? path.resolve(file).toLowerCase() : path.resolve(file);

function connectDocker(root) {
  const release = releaseContext(path.resolve(__dirname,"../.."));
  invariant(!release || release.root===root,"VPS Compose must use the verified project root");
  const locations = process.platform === "win32" ? [
    [process.env.ProgramFiles, "Docker/Docker/resources/bin/docker.exe"],
    [process.env.LOCALAPPDATA, "Programs/DockerDesktop/resources/bin/docker.exe"],
  ] : [];
  const binary = process.env.DOCKER_BINARY || locations
    .filter(([base]) => base)
    .map(([base, relative]) => path.join(base, relative))
    .find(file => fs.existsSync(file)) || "docker";
  const environment = { ...process.env };
  for (const key of ["DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_TLS_VERIFY", "DOCKER_CERT_PATH", "COMPOSE_FILE", "COMPOSE_PROJECT_NAME", "COMPOSE_ENV_FILES"]) delete environment[key];
  if (release) {
    for (const key of Object.keys(environment)) {
      if (key !== "PATH" && key !== "HOME" && key !== "DOCKER_CONFIG") delete environment[key];
    }
    Object.assign(environment,release.composeEnv);
  }
  let baseArgs = [];
  let operationFd;
  function call(args, { input, binaryOutput = false, show = false } = {}) {
    try {
      return execFileSync(binary, [...baseArgs, ...args], {
        cwd: root,
        env: environment,
        input,
        stdio: [input === undefined ? "ignore" : "pipe", show ? "inherit" : "pipe", "pipe",
          ...(operationFd === undefined ? [] : [operationFd])],
        encoding: binaryOutput ? null : "utf8",
        maxBuffer: 512 * 1024 * 1024,
        timeout: 900_000,
        windowsHide: true,
      });
    } catch (error) {
      const info = error.stderr?.toString() ?? "";
      const pgCode = info.match(/(?:FATAL|ERROR):\s+([0-9A-Z]{5}):/)?.[1];
      const code = pgCode ?? (info.includes("permission denied for database") ? "42501" : undefined);
      throw Object.assign(new Error(`Docker ${args[0]} failed${code ? ` (${code})` : ""}; command output withheld to protect connection credentials.`), { pgCode: code, causeCode: error.code });
    }
  }
  const endpoint = call(["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"]).trim();
  invariant(process.platform === "win32" ? /^npipe:\/\/\/\/\.\/pipe\//.test(endpoint) : endpoint === "unix:///var/run/docker.sock",
    "Refusing to use a non-local Docker engine");
  baseArgs = ["--host", endpoint];
  const composeBase = ["compose", "--project-directory", root, "--project-name", PROJECT,
    ...(release ? ["--env-file",path.join(root,".env")] : [])];
  function container(service, required = true) {
    const ids = call(["ps", "-aq", "--filter", `label=com.docker.compose.project=${PROJECT}`,
      "--filter", `label=com.docker.compose.service=${service}`]).trim().split(/\s+/).filter(Boolean);
    if (!ids.length && !required) return null;
    invariant(ids.length === 1, `Expected exactly one local ${service} container`);
    const info = JSON.parse(call(["inspect", ids[0]]))[0];
    invariant(normalize(info.Config.Labels["com.docker.compose.project.working_dir"]) === normalize(root),
      `Refusing ${service}: the container belongs to another checkout`);
    return info;
  }
  function containers(names, required = true) {
    const ids = call(["ps","-aq","--filter",`label=com.docker.compose.project=${PROJECT}`]).trim().split(/\s+/).filter(Boolean);
    const found = new Map();
    for (const item of ids.length ? JSON.parse(call(["inspect",...ids])) : []) {
      const labels = item.Config.Labels;
      const name = labels["com.docker.compose.service"];
      if (!names.includes(name) || labels["com.docker.compose.oneoff"]?.toLowerCase()==="true") continue;
      invariant(!found.has(name) && normalize(labels["com.docker.compose.project.working_dir"])===normalize(root),
        `Unexpected local container for ${name}`);
      found.set(name,item);
    }
    return names.map(name=>{
      const item=found.get(name);
      invariant(item || !required,`Missing local ${name} container`);
      return item;
    });
  }
  return {
    call,
    release,
    container,
    containers,
    carryOperationLock(fd) { operationFd = fd; },
    compose(files, args, options) { return call([...composeBase, ...files.flatMap(file => ["-f", file]), ...args], options); },
  };
}

function containerEnv(container) {
  return Object.fromEntries(container.Config.Env.map(entry => {
    const index = entry.indexOf("=");
    return [entry.slice(0, index), entry.slice(index + 1)];
  }));
}

module.exports = { connectDocker, containerEnv };
