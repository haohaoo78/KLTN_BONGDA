"use strict";

// Optional read-only browser evidence. Importing this module never launches a
// browser, logs in or changes Demo mode. The caller prepares it BEFORE taking
// data fingerprints, then captures after its separately coordinated PS command.
const fs = require("node:fs"), path = require("node:path"), { spawn } = require("node:child_process");
const { createRequire } = require("node:module");
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
function check(value, message) { if (!value) throw Error(`[official-demo/browser] ${message}`); }
function inside(root, target) { const relative = path.relative(root, path.resolve(target)); return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative); }
function findBrowser(options = {}) {
  const override = options.executable || process.env.CHROME_BINARY || process.env.BROWSER_BINARY;
  if (override) { check(fs.existsSync(override), "The configured browser executable is missing"); return path.resolve(override); }
  const names = process.platform === "win32" ? ["chrome.exe", "msedge.exe", "chromium.exe"] : ["google-chrome", "chromium", "chromium-browser", "microsoft-edge"];
  const candidates = (process.env.PATH || "").split(path.delimiter).flatMap(directory => names.map(name => path.join(directory, name)));
  for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].filter(Boolean)) {
    candidates.push(path.join(base, "Google/Chrome/Application/chrome.exe"), path.join(base, "Microsoft/Edge/Application/msedge.exe"));
  }
  if (process.platform === "darwin") candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge");
  const result = candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
  check(result, "No Chromium browser found; set CHROME_BINARY/BROWSER_BINARY or use an existing local CDP endpoint");
  return result;
}
function socketImplementation(root) {
  if (typeof globalThis.WebSocket === "function") return globalThis.WebSocket;
  try { return createRequire(path.join(root, "apps/web-client/package.json"))("ws"); }
  catch { throw Error("Browser evidence needs Node with WebSocket support (Node 22 recommended) or the optional ws package"); }
}
async function connect(url, root) {
  const Socket = socketImplementation(root), socket = new Socket(url), pending = new Map(), listeners = new Set();
  let sequence = 0, closed = false;
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", () => reject(Error("Local browser CDP connection failed")), { once: true }); });
  socket.addEventListener("message", event => {
    const message = JSON.parse(String(event.data));
    if (message.id) {
      const item = pending.get(message.id); if (!item) return; pending.delete(message.id); clearTimeout(item.timer);
      if (message.error) {
        const error = Error(`CDP ${item.method} failed (${message.error.code})`);
        error.cdpCode = message.error.code;
        error.cdpMessage = String(message.error.message || "").replace(/[\r\n]/g, " ").slice(0, 200);
        item.reject(error);
      } else item.resolve(message.result || {});
    } else for (const listener of listeners) listener(message);
  });
  socket.addEventListener("close", () => { closed = true; for (const item of pending.values()) { clearTimeout(item.timer); item.reject(Error("Local browser CDP connection closed")); } pending.clear(); });
  return {
    call(method, params = {}, sessionId) {
      check(!closed, "The browser connection is closed");
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(Error(`CDP ${method} timed out`)); }, 30000);
        pending.set(id, { resolve, reject, timer, method });
        socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      });
    },
    listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    close() { socket.close(); },
  };
}
function cookieParts(value) {
  const [pair, ...attributes] = value.split(";"), split = pair.indexOf("=");
  check(split > 0, "Malformed login cookie");
  const result = { name: pair.slice(0, split), value: pair.slice(split + 1), path: "/", httpOnly: true, sameSite: "Lax" };
  for (const attribute of attributes) {
    const [raw, ...rest] = attribute.trim().split("="), key = raw.toLowerCase(), content = rest.join("=");
    if (key === "path") result.path = content;
    if (key === "secure") result.secure = true;
    if (key === "samesite" && ["Lax", "Strict", "None"].includes(content)) result.sameSite = content;
  }
  return result;
}
function portOrigin(container, port) {
  const value = container.HostConfig.PortBindings?.[`${port}/tcp`]?.[0]?.HostPort;
  check(/^\d+$/.test(value || ""), `No published host port for ${port}`);
  return `http://127.0.0.1:${value}`;
}
async function prepareDemoBrowser(ctx, options = {}) {
  check(ctx.state.verification?.initial?.passed && ctx.state.resetSafety?.mailDrained && ctx.state.resetSafety?.originalRuntimeEnvironmentVerified, "Finish seed verification and SMTP restoration before preparing browser evidence");
  check(ctx.password === "123456789", "Use the fixed official fixture credentials, never legacy audit credentials");
  const root = fs.realpathSync(ctx.root), fetcher = options.fetch || fetch, project = ctx.state.runtimeSnapshot?.project;
  check(project && /^[A-Za-z0-9._-]+$/.test(ctx.runId), "A verified official run and Compose project are required");
  const docker = async args => {
    const value = await ctx.docker(args, { sensitive: true, timeout: 180000 });
    return typeof value === "string" ? value : value.stdout ?? value.output;
  };
  const inspectServices = async () => {
    const result = {}, ids = (await docker(["ps", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.ID}}"])).trim().split(/\s+/).filter(Boolean);
    for (const id of ids) { const item = JSON.parse(await docker(["inspect", id]))[0], name = item.Config.Labels?.["com.docker.compose.service"]; if (name) result[name] = item; }
    check(result["web-client"]?.State.Running && result["api-gateway"]?.State.Running, "The official frontend and gateway must be running");
    return result;
  };
  const services = await inspectServices(), webBase = portOrigin(services["web-client"], 80), apiBase = `${portOrigin(services["api-gateway"], 8080)}/api`;
  for (const name of ["auth-service", "tournament-service", "match-service"]) {
    check(services[name]?.State.Running, `Official ${name} is not running before browser preparation`);
    const environment = Object.fromEntries(services[name].Config.Env.map(value => { const i = value.indexOf("="); return [value.slice(0, i), value.slice(i + 1)]; }));
    check(["development", "test"].includes(environment.NODE_ENV || "development"), "Browser fixture evidence is restricted to development/test");
  }
  // TEST01 may have been deliberately closed by the separate positive API
  // proof. TEST02 remains open, so its existing Demo expiry button is usable.
  const btcTournamentKey = options.btcTournamentKey || "TEST02";
  const tid = ctx.state.tournaments[btcTournamentKey]?.id, referee = ctx.state.accounts.referee01;
  check(tid && referee?.id, "The existing BTC tournament and referee01 identities are required");
  const assigned = (await ctx.sql("sfl_scheduling", `SELECT s.match_id FROM schedules s JOIN schedule_referee_assignments a ON a.schedule_id=s.id
    WHERE a.referee_id=$1 AND a.is_active=TRUE ORDER BY s.scheduled_date,s.id LIMIT 1`, [referee.id])).rows[0]?.match_id;
  check(assigned, "referee01 needs its existing completed-match assignment; do not assign the final for this check");
  const actors = [
    { key: "admin", route: "/admin?section=accounts", positive: false },
    { key: "btc", route: `/btc?manageTournament=${tid}`, positive: "TOURNAMENT", tournamentKey: btcTournamentKey },
    { key: "t01.captain", route: "/team?section=myTeamMatches", positive: false },
    { key: "t01.player08", route: "/player?section=playerSchedule", positive: false },
    { key: "referee01", route: `/referee/matches/${assigned}/operation`, positive: "MATCH" },
    { key: "viewer01", route: "/viewer?section=matches", positive: false },
    { key: "guest", route: "/", positive: false },
  ].filter(actor => !options.actorKeys || options.actorKeys.includes(actor.key));
  check(actors.length > 0, "At least one existing actor page is required");
  if (options.screenshotsOnly) check(ctx.state.verification.demoBrowser?.passed === true, "Supplemental screenshots require the existing completed on/off proof");
  const output = path.join(root, "output/official-demo-browser", ctx.runId);
  fs.mkdirSync(output, { recursive: true }); check(inside(root, fs.realpathSync(output)), "Browser output escaped the repository");
  check(inside(root, ctx.privateDir), "A repository-private profile directory is required");
  fs.mkdirSync(ctx.privateDir, { recursive: true });
  const cookies = new Map();
  // These are the only POSTs made by this helper, all before the caller's data
  // baseline. Browser requests are read-only and never refresh/login again.
  for (const actor of actors.filter(actor => actor.key !== "guest")) {
    const account = ctx.manifest.accounts.find(account => account.key === actor.key);
    check(account?.email === `sancodemo.${actor.key}@gmail.com`, `Unexpected official actor ${actor.key}`);
    const response = await fetcher(`${apiBase}/auth/login`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, password: "123456789" }), signal: AbortSignal.timeout(30000) });
    check(response.ok, `Actual login failed for ${actor.key}`);
    const values = response.headers.getSetCookie().map(cookieParts); await response.body?.cancel();
    check(values.length, `No actual session cookie for ${actor.key}`); cookies.set(actor.key, values);
  }
  let child, client, busy = false, closed = false;
  const contexts = [], pages = [], modes = {};
  const report = { runId: ctx.runId, preparedAt: new Date().toISOString(), passed: null, modes,
    policy: "Ordinary actor logins and page-read warmups precede captures; browser blocks every non-GET/HEAD/OPTIONS request; only local stage/scope controls are used",
    scope: options.screenshotsOnly ? "Supplemental loaded screenshots; the completed seven-actor on/off proof is retained" : "Seven-actor on/off controls" };
  const persist = async () => {
    if (options.screenshotsOnly) ctx.state.verification.demoBrowser.finalScreens = report;
    else {
      ctx.state.verification.demoBrowser = report;
      if (ctx.state.verification.demo) ctx.state.verification.demo.ui = report;
    }
    fs.writeFileSync(path.join(output, options.screenshotsOnly ? "browser-final-screens.json" : "browser-evidence.json"), JSON.stringify(report, null, 2));
    await ctx.save();
  };
  async function close() {
    if (closed) return report; closed = true;
    if (client) {
      for (const context of contexts) try { await client.call("Target.disposeBrowserContext", { browserContextId: context }); } catch {}
      if (child) try { await client.call("Browser.close"); } catch {}
      client.close();
    }
    if (child && child.exitCode === null) child.kill();
    await persist(); return report;
  }
  try {
    let browserSocket;
    if (options.cdpUrl) {
      const url = new URL(options.cdpUrl); check(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "Only a local explicitly provided CDP endpoint is allowed");
      const info = await fetcher(new URL("/json/version", url), { signal: AbortSignal.timeout(5000) }).then(response => response.json()); browserSocket = info.webSocketDebuggerUrl;
    } else {
      const profile = fs.mkdtempSync(path.join(ctx.privateDir, "browser-profile-"));
      child = spawn(findBrowser(options), ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
        "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
      let launchError; child.on("error", error => { launchError = error; });
      const deadline = Date.now() + 30000, activePort = path.join(profile, "DevToolsActivePort");
      while (Date.now() < deadline && !fs.existsSync(activePort)) { check(!launchError && child.exitCode === null, "The isolated headless browser could not start"); await pause(200); }
      check(fs.existsSync(activePort), "The browser did not expose its private DevTools port");
      const [port, endpoint] = fs.readFileSync(activePort, "utf8").trim().split(/\r?\n/);
      check(/^\d+$/.test(port) && endpoint.startsWith("/devtools/browser/"), "Unexpected private DevTools endpoint");
      browserSocket = `ws://127.0.0.1:${port}${endpoint}`;
    }
    client = await connect(browserSocket, root);
    for (const actor of actors) {
      ctx.log(`Read-only browser warm-up: ${actor.key}`);
      const context = await client.call("Target.createBrowserContext"); contexts.push(context.browserContextId);
      const target = await client.call("Target.createTarget", { url: "about:blank", browserContextId: context.browserContextId });
      const { sessionId } = await client.call("Target.attachToTarget", { targetId: target.targetId, flatten: true });
      const page = { actor, sessionId, events: [], blocked: [], interceptionErrors: [], canceledReads: [] };
      const send = (method, params) => client.call(method, params, sessionId);
      client.listen(message => {
        if (message.sessionId !== sessionId) return;
        if (message.method === "Network.responseReceived") {
          const response = message.params.response;
          if (response.url.startsWith(webBase) && new URL(response.url).pathname.startsWith("/api/")) page.events.push({ path: new URL(response.url).pathname, status: response.status });
        }
        if (message.method === "Fetch.requestPaused") {
          const { requestId, request } = message.params, allowed = ["GET", "HEAD", "OPTIONS"].includes(request.method);
          if (!allowed) { const url = new URL(request.url); page.blocked.push({ method: request.method, origin: url.origin, path: url.pathname, resourceType: message.params.resourceType }); }
          void send(allowed ? "Fetch.continueRequest" : "Fetch.failRequest", allowed ? { requestId } : { requestId, errorReason: "BlockedByClient" })
            .catch(error => {
              if (closed) return;
              const url = new URL(request.url), detail = { method: request.method, origin: url.origin, path: url.pathname,
                operation: allowed ? "continueRead" : "blockWrite", code: error.cdpCode ?? null, message: error.cdpMessage || error.message };
              // React navigation and aborted fetch/SSE reads can cancel a paused
              // GET before CDP continues it. This is not an attempted write.
              if (allowed && [-32000, -32602].includes(error.cdpCode) && /Invalid InterceptionId|Invalid RequestId|No resource with given identifier|Request is already handled/i.test(error.cdpMessage || "")) page.canceledReads.push(detail);
              else page.interceptionErrors.push(detail);
            });
        }
      });
      await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
      await send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
      await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
      for (const cookie of cookies.get(actor.key) || []) await send("Network.setCookie", { ...cookie, url: webBase });
      page.evaluate = async expression => { const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); check(!result.exceptionDetails, "Read-only DOM inspection failed"); return result.result.value; };
      page.wait = async predicate => { const deadline = Date.now() + 90000; while (Date.now() < deadline) { if (await predicate()) return; await pause(200); } throw Error(`[official-demo/browser] Page did not become ready for ${actor.key}`); };
      page.navigate = async () => {
        page.events = []; page.blocked = []; page.interceptionErrors = []; page.canceledReads = [];
        await send("Page.navigate", { url: webBase + actor.route });
        await page.wait(() => page.evaluate("document.readyState==='complete' && !!document.querySelector('h1')"));
        if (actor.key !== "guest") await page.wait(() => page.evaluate("!!document.querySelector('.account-sidebar')"));
        if (actor.key !== "guest") {
          const account = ctx.manifest.accounts.find(item => item.key === actor.key);
          const identity = await page.evaluate("fetch('/api/auth/me',{credentials:'include'}).then(async r=>{const body=await r.json();return{status:r.status,userId:body.user?.userId,roles:body.user?.roles}})");
          check(identity.status === 200 && identity.userId === account.id && account.roles.every(role => identity.roles?.includes(role)), `The browser is not authenticated as the expected ${actor.key} actor`);
          page.identity = { userId: identity.userId, roles: identity.roles };
        }
        if (["t01.captain", "t01.player08"].includes(actor.key)) {
          const official = ctx.state.tournaments.TEST04.id;
          await page.wait(() => page.evaluate(`!![...document.querySelectorAll('.actor-filter-bar select')].find(s=>[...s.options].some(o=>o.value===${JSON.stringify(official)}))`));
          await page.evaluate(`(()=>{const s=[...document.querySelectorAll('.actor-filter-bar select')].find(s=>[...s.options].some(o=>o.value===${JSON.stringify(official)}));s.value=${JSON.stringify(official)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
          await page.wait(() => page.evaluate("!!document.querySelector('.captain-result-count') && !document.querySelector('.captain-result-count').textContent.includes('Đang tải') && !!document.querySelector('.captain-stage-group')"));
          if (actor.key === "t01.captain") await page.wait(() => page.evaluate("!document.querySelector('.captain-result-count').textContent.includes('Đang kiểm tra') && ![...document.querySelectorAll('.captain-lineup-stats strong')].some(e=>e.textContent.includes('…'))"));
          if (actor.key === "t01.player08") await page.wait(() => page.evaluate("document.body.innerText.includes('Treo giò trận này') || document.body.innerText.includes('Treo giò')"));
        }
        if (actor.positive === "MATCH") {
          // The existing stage tabs only select local presentation state. The
          // completed fixture normally opens its report tab; its Demo panel is
          // on the preparation tab. All non-read HTTP requests stay blocked.
          await page.wait(() => page.evaluate("!!document.querySelector('.rf-stages button')"));
          await page.evaluate("[...document.querySelectorAll('.rf-stages button')].find(b=>b.textContent.includes('Trước trận'))?.click()");
        }
        if (actor.positive) await page.wait(() => Promise.resolve(page.events.some(event => event.path.endsWith("/demo-time"))));
        await pause(1000);
      };
      page.screenshot = async name => {
        const image = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(image.data, "base64"));
        fs.writeFileSync(path.join(output, `${name}.txt`), await page.evaluate("document.body.innerText"), "utf8");
        return path.relative(root, path.join(output, `${name}.png`)).replace(/\\/g, "/");
      };
      try { await page.navigate(); }
      catch (error) { try { report.warmupFailureScreenshot = await page.screenshot(`warmup-${actor.key.replace(/[^A-Za-z0-9_-]/g, "-")}-failure`); } catch {} throw error; }
      if (page.blocked.length || page.interceptionErrors.length) {
        report.warmupBlockedRequests = { actor: actor.key, requests: [...page.blocked], interceptionErrors: [...page.interceptionErrors], api: [...page.events] };
        report.warmupFailureScreenshot = await page.screenshot(`warmup-${actor.key.replace(/[^A-Za-z0-9_-]/g, "-")}-blocked`);
        await persist();
      }
      report.warmupCanceledReads ||= {};
      if (page.canceledReads.length) report.warmupCanceledReads[actor.key] = [...page.canceledReads];
      check(!page.blocked.length, `A non-read request was blocked during warm-up (${actor.key}); inspect warmupBlockedRequests`);
      check(!page.interceptionErrors.length, `A browser interception protocol error occurred during warm-up (${actor.key}); inspect warmupBlockedRequests`);
      pages.push(page);
    }
    report.warmupCompletedAt = new Date().toISOString(); await persist();
    return { close, get report() { return report; }, async capture(mode) {
      check(!busy && !closed && ["on", "off"].includes(mode), "Capture must run serially with an explicit on/off mode"); busy = true;
      const result = { mode, passed: false, startedAt: new Date().toISOString(), actors: [] }; modes[mode] = result;
      try {
        const current = await inspectServices(); result.runtimeFlags = {};
        result.frontend = { origin: webBase, containerImageId: current["web-client"].Image };
        for (const service of ["tournament-service", "match-service"]) {
          check(current[service]?.State.Running, `${service} is not running during browser capture`);
          const env = Object.fromEntries(current[service].Config.Env.map(value => { const i = value.indexOf("="); return [value.slice(0, i), value.slice(i + 1)]; }));
          check(env.DEMO_TIME_ENABLED === String(mode === "on"), "Browser capture mode differs from the actual runtime flag");
          check(env.DEMO_TIME_TOURNAMENT_IDS === (mode === "on" ? "*" : ""), "Browser capture tournament scope differs from the shared command");
          if (service === "match-service") check(env.SCHEDULING_TEST_API_ENABLED === String(mode === "on"), "Browser capture scheduling test flag differs from the shared command");
          result.runtimeFlags[service] = { DEMO_TIME_ENABLED: env.DEMO_TIME_ENABLED, DEMO_TIME_TOURNAMENT_IDS: env.DEMO_TIME_TOURNAMENT_IDS,
            ...(service === "match-service" ? { SCHEDULING_TEST_API_ENABLED: env.SCHEDULING_TEST_API_ENABLED } : {}) };
        }
        for (const page of pages) {
          ctx.log(`Read-only browser capture ${mode}: ${page.actor.key}`);
          await page.navigate();
          const observed = await page.evaluate(`(()=>{const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const buttons=[...document.querySelectorAll('button.demo-time-button')].filter(visible);const panels=[...document.querySelectorAll('.rf-demo-time-card')].filter(visible);const reset=[...document.querySelectorAll('button')].filter(e=>visible(e)&&/^Reset dữ liệu (test|kiểm thử)/.test(e.textContent.trim()));const errors=[...document.querySelectorAll('.demo-time-inline .form-error,.rf-demo-time-card [role=alert]')].filter(visible);return{path:location.pathname+location.search,heading:document.querySelector('h1')?.textContent?.trim(),demoButtons:buttons.map(e=>({text:e.textContent.trim(),disabled:e.disabled})),demoPanels:panels.length,testResetButtons:reset.map(e=>e.textContent.trim()),demoErrors:errors.map(e=>e.textContent.trim())};})()`);
          const anyDemo = observed.demoButtons.length + observed.demoPanels + observed.testResetButtons.length;
          const expected = mode === "on" && page.actor.positive;
          let passed = expected ? page.actor.positive === "TOURNAMENT" ? observed.demoButtons.some(button => !button.disabled) : observed.demoPanels > 0 : anyDemo === 0;
          passed &&= page.blocked.length === 0 && page.interceptionErrors.length === 0 && observed.demoErrors.length === 0 && !page.events.some(event => event.status >= 500);
          if (expected) await page.evaluate("document.querySelector('button.demo-time-button,.rf-demo-time-card')?.scrollIntoView({block:'center'})");
          const filename = `${options.screenshotsOnly ? "final-" : ""}${mode}-${page.actor.key.replace(/[^A-Za-z0-9_-]/g, "-")}`, screenshot = await page.screenshot(filename);
          result.actors.push({ actor: page.actor.key, tournamentKey: page.actor.tournamentKey || null, passed, expectedDemo: Boolean(expected), authenticatedIdentity: page.identity || null, observed, screenshot,
            api: page.events, blockedMutationRequests: page.blocked, interceptionErrors: page.interceptionErrors, canceledReadRequests: page.canceledReads });
        }
        result.passed = result.actors.length === actors.length && result.actors.every(actor => actor.passed);
        check(result.passed, `Rendered Demo control expectations failed in ${mode}; read the screenshots and structured evidence`);
        return result;
      } catch (error) { result.error = error.message; throw error; }
      finally {
        busy = false; result.completedAt = new Date().toISOString();
        report.passed = options.screenshotsOnly ? Object.values(modes).length > 0 && Object.values(modes).every(item=>item.passed) : modes.on && modes.off ? Boolean(modes.on.passed && modes.off.passed) : null;
        await persist();
      }
    } };
  } catch (error) { report.error = error.message; report.passed = false; await close(); throw error; }
}

module.exports = { prepareDemoBrowser, findBrowser, cookieParts };
