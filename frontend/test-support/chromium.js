import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export async function until(read, timeout = 5000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await read();
    if (value) return value;
    await delay(70);
  }
  throw new Error("Condition did not become true");
}

const keys = { Enter: 13, Escape: 27, Tab: 9, " ": 32, ArrowLeft: 37, ArrowRight: 39, PageDown: 34 };

export async function openChromium(profile) {
  const defaultExecutable = process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "chromium";
  const child = spawn(process.env.CHROME_PATH || defaultExecutable, [
    "--headless=new", "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--disable-extensions", "--no-proxy-server", "--mute-audio",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    "about:blank",
  ], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let startupError;
  let stderr = "";
  child.on("error", (error) => { startupError = error; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr = (stderr + chunk).slice(-1800); });

  let socket;
  let protocol;
  const pending = new Map();
  let requestId = 0;
  const exceptions = [];
  const consoleErrors = [];
  const resourceErrors = [];
  const close = async () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    const exited = new Promise((resolveExit) => child.once("exit", resolveExit));
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ id: ++requestId, method: "Browser.close" }));
    } else {
      child.kill();
    }
    await Promise.race([exited, delay(2000)]);
    if (child.exitCode === null && child.signalCode === null) child.kill();
    socket?.close();
  };

  const send = (method, params = {}) => new Promise((accept, reject) => {
    const id = ++requestId;
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chromium did not respond to ${method}`));
    }, 8000);
    pending.set(id, { accept, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });

  try {
    const port = await until(async () => {
      if (startupError) throw startupError;
      if (child.exitCode !== null) throw new Error(`Chromium exited ${child.exitCode}`);
      const portFile = await readFile(resolve(profile, "DevToolsActivePort"), "utf8").catch(() => "");
      return Number(portFile.split("\n")[0]);
    });
    const devTools = `http://127.0.0.1:${port}`;
    protocol = await (await fetch(`${devTools}/json/version`)).json();
    const pages = await (await fetch(`${devTools}/json/list`)).json();
    socket = new WebSocket(pages.find((page) => page.type === "page").webSocketDebuggerUrl);
    await new Promise((accept, reject) => {
      socket.addEventListener("open", accept, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    socket.addEventListener("message", (event) => {
      const { id, method, params, error, result } = JSON.parse(event.data);
      if (method === "Runtime.exceptionThrown") exceptions.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        consoleErrors.push(params.args.map(({ value, description }) => value ?? description));
      }
      if (method === "Log.entryAdded" && params.entry.level === "error") {
        resourceErrors.push(params.entry);
      }
      if (!pending.has(id)) return;
      const task = pending.get(id);
      pending.delete(id);
      clearTimeout(task.timeout);
      if (error) task.reject(new Error(error.message));
      else task.accept(result);
    });
    for (const method of ["Page.enable", "Runtime.enable", "Network.enable", "Log.enable"]) await send(method);
    await send("Network.setCacheDisabled", { cacheDisabled: true });
  } catch (error) {
    await close();
    throw new Error(`${error.message}\n${stderr}`, { cause: error });
  }

  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const query = (selector, callback) => evaluate(`(${callback})(document.querySelector(${JSON.stringify(selector)}))`);
  let touch = false;

  return {
    send, evaluate, query, close, exceptions, consoleErrors, resourceErrors,
    async viewport(width, height, mobile = false) {
      touch = mobile;
      await send("Emulation.setDeviceMetricsOverride", {
        width, height, mobile, deviceScaleFactor: mobile ? 2 : 1, screenWidth: width, screenHeight: height,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: 5 });
    },
    async load(url) {
      const { errorText } = await send("Page.navigate", { url });
      if (errorText) throw new Error(errorText);
      await until(() => evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === "complete" && !!document.querySelector("#home h1")`));
      await evaluate("document.fonts.ready.then(() => true)");
    },
    async key(key, modifiers = 0) {
      const options = { key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: keys[key], modifiers };
      const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
      await send("Input.dispatchKeyEvent", { ...options, type: text ? "keyDown" : "rawKeyDown", text });
      await send("Input.dispatchKeyEvent", { ...options, type: "keyUp" });
    },
    async click(selector, { scroll = true, checkHit = true, useTouch = touch } = {}) {
      const result = await evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        if (!element) throw Error("Missing ${selector.replaceAll('"', "'")}");
        if (${scroll}) element.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        const r = element.getBoundingClientRect();
        const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
        const hit = document.elementFromPoint(x, y);
        return { x, y, hit: element.contains(hit), actual: hit?.outerHTML.slice(0, 140) };
      })()`);
      const { x, y } = result;
      if (checkHit && !result.hit) throw new Error(`Click on ${selector} at ${x}, ${y} reached ${result.actual}`);
      if (useTouch) {
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      }
      return result;
    },
    async screenshot(file) {
      const { data } = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
      await writeFile(file, Buffer.from(data, "base64"));
    },
    version: protocol.Browser,
  };
}
