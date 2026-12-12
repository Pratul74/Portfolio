import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { cpus, release } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { build, preview } from "vite";
import { openChromium, until } from "../test-support/chromium.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const evidenceDir = process.env.PORTFOLIO_EVIDENCE_DIR && resolve(process.env.PORTFOLIO_EVIDENCE_DIR);
const navigation = ["home", "about", "skills", "projects", "contact"];
const viewports = [[360, 800, true], [390, 844, true], [430, 932, true], [768, 1024, true], [844, 390, true], [1920, 1080, false]];
const form = "#contact form";
const submit = `${form} button[type=submit]`;
const mailLink = '#contact .sc-flip > div a';
const editDraft = "#contact .sc-flip > div button";
const deck = '[aria-label^="Project card deck"]';
const card = `${deck} button[aria-label$="card"]`;
const deckDisplays = ["STACK", "FAN", "GRID", "RING"];
const layoutButton = (label) => `button[aria-label="${label} layout"]`;
const modal = "dialog[open]";
const modalClose = `${modal} [data-initial-focus]`;
const sys = 'button[aria-label="Open system status"]';
const menu = 'button[aria-controls="nv-menu"]';
const draft = { name: "Local QA", email: "qa+draft@example.invalid", message: "Résumé & 100% scope?\nSecond line + emoji 🚀." };
const isFocused = (element) => element === document.activeElement;

async function serveBuild(t, outDir) {
  await build({
    root, logLevel: "error",
    build: { outDir, emptyOutDir: true },
  });
  const server = await preview({
    root, configFile: false, logLevel: "error", appType: "mpa",
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  t.after(() => server.close());
  return `http://127.0.0.1:${server.httpServer.address().port}/`;
}

test("production preview reliability", { timeout: 180000 }, async (t) => {
  const tempParent = resolve(root, "../tmp");
  await mkdir(tempParent, { recursive: true });
  const work = await mkdtemp(resolve(tempParent, "portfolio-regression-"));
  let browser;
  const report = {
    protocol: {
      date: new Date().toISOString(), node: process.version, platform: process.platform, osRelease: release(),
      cpu: cpus()[0]?.model, logicalCpus: cpus().length, build: "Vite production preview",
      emulation: "Headless Chromium, DPR 2 for touch and DPR 1 for desktop, unthrottled CPU and network, disabled cache, remote DNS blocked",
    },
    checks: [], viewports: [], performance: [],
  };
  t.after(async () => {
    if (browser) await browser.close();
    if (evidenceDir) await writeFile(resolve(evidenceDir, "BROWSER_REGRESSION.json"), JSON.stringify(report, null, 2));
    assert.equal(dirname(work), tempParent);
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });
  if (evidenceDir) await mkdir(evidenceDir, { recursive: true });

  const base = await serveBuild(t, resolve(work, "dist"));
  browser = await openChromium(resolve(work, "profile"));
  report.protocol.browser = browser.version;
  const { click, evaluate, load, query, key, send } = browser;
  const shot = async (name) => {
    if (evidenceDir) await browser.screenshot(resolve(evidenceDir, `${name}.png`));
  };
  const check = (name, run) => t.test(name, async () => {
    try {
      report.checks.push({ name, status: "pass", observation: await run() });
    } catch (error) {
      report.checks.push({ name, status: "fail", error: error.message });
      throw error;
    }
  });
  const hash = (id) => until(() => evaluate(`location.hash === "#${id}"`));
  const focus = (selector) => query(selector, (element) => element.focus({ preventScroll: true }));
  const jump = (id) => query(`#${id}`, (element) => element.scrollIntoView({ block: "start", behavior: "instant" }));

  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.sample = { lcp: null, cls: 0, shifts: [] };
    new PerformanceObserver(list => { sample.lcp = list.getEntries().at(-1)?.startTime; })
      .observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        const previous = sample.shifts.at(-1);
        const group = !previous || entry.startTime - previous.last > 1000 || entry.startTime - previous.first > 5000
          ? { first: entry.startTime, value: 0 } : sample.shifts.pop();
        group.last = entry.startTime;
        group.value += entry.value;
        sample.shifts.push(group);
        sample.cls = Math.max(sample.cls, group.value);
      }
    }).observe({ type: "layout-shift", buffered: true });
  ` });

  await check("responsive hero, navigation entry and document width", async () => {
    for (const [width, height, touch] of viewports) {
      await browser.viewport(width, height, touch);
      await load(`${base}?viewport=${width}`);
      await delay(650);
      const sample = await evaluate(`(() => {
        const box = element => {
          const r = element.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        const title = document.querySelector("#home h1");
        const titleText = document.createRange();
        titleText.selectNodeContents(title);
        const button = document.querySelector('[aria-controls="nv-menu"]');
        const action = document.querySelector('#home a[href="#contact"]');
        return { width: innerWidth, height: innerHeight, dpr: devicePixelRatio, clientWidth: document.documentElement.clientWidth, documentWidth: document.documentElement.scrollWidth,
          title: box(titleText), titleText: title.textContent.trim(), action: box(action), menu: box(button),
          actionHit: action.contains(document.elementFromPoint((box(action).left + box(action).right) / 2, (box(action).top + box(action).bottom) / 2)) };
      })()`);
      report.viewports.push(sample);
      await shot(`hero-${width}x${height}`);
      assert.equal(sample.width, width);
      assert.equal(sample.documentWidth, sample.clientWidth, `document overflow at ${width}`);
      assert.ok(sample.titleText.includes("Pratul"));
      assert.ok(sample.title.left >= 0 && sample.title.right <= width, `heading clips at ${width}`);
      assert.ok(sample.action.left >= 0 && sample.action.right <= width, `action clips at ${width}`);
      assert.ok(sample.action.top >= 0 && sample.action.bottom <= height, `action outside initial crop at ${width}×${height}`);
      assert.ok(sample.actionHit, `contact action center unavailable at ${width}×${height}`);
      if (touch) assert.ok(sample.menu.width >= 44 && sample.menu.right <= width, `menu inaccessible at ${width}`);
    }
    return report.viewports;
  });

  await check("Warmline launcher opens a new tab from touch and keyboard", async () => {
    const launcher = 'a[aria-label="Open Warmline chatbot (opens in a new tab)"]';
    const destination = "https://warmline.pratulkumar.online/c/1aFjv9YYNvbipP3r8uBdDg";
    const footer = "footer:not(section footer)";
    const observations = [];

    for (const [width, height, touch] of [[390, 844, true], [1280, 800, false]]) {
      await browser.viewport(width, height, touch);
      const portfolio = `${base}?warmline=${width}`;
      await load(portfolio);
      const bounds = await query(launcher, (element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      });
      assert.ok(bounds.width >= 44 && bounds.height >= 44);
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
      assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
      await query(footer, (element) => element.scrollIntoView({ block: "end", behavior: "instant" }));
      const footerLinks = await query(footer, (element) => [...element.querySelectorAll("a")].map((link) => {
        const { x, y, width, height } = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }));
      assert.deepEqual(footerLinks, [true, true], `footer links at ${width}px`);

      if (touch) {
        await click(launcher, { scroll: false });
      } else {
        await focus(launcher);
        assert.ok(await query(launcher, isFocused));
        assert.ok(await query(launcher, (element) => element.tabIndex === 0));
        await key("Enter");
      }
      const tab = await until(async () => {
        const { targetInfos } = await send("Target.getTargets");
        return targetInfos.find(({ type, url }) => type === "page" && url === destination);
      });
      await send("Target.closeTarget", { targetId: tab.targetId });
      assert.equal(tab.canAccessOpener, false);
      assert.equal(await evaluate("location.href"), portfolio);
      observations.push({ width, height, input: touch ? "touch" : "keyboard", launcher: bounds, footerLinks });
    }
    return observations;
  });

  await check("desktop anchors, browser Back, direct load and honest résumé", async () => {
    await browser.viewport(1920, 1080);
    await load(`${base}?navigation`);
    await delay(650);
    const destinations = await evaluate(`(() => {
      const ids = [...document.querySelectorAll("[id]")].map(node => node.id);
      return [...new Set([...document.querySelectorAll('a[href^="#"]')].map(a => a.hash.slice(1)))].map(id => [id, ids.filter(value => value === id).length]);
    })()`);
    assert.deepEqual(destinations.map(([id]) => id).sort(), [...navigation].sort());
    assert.ok(destinations.every(([, count]) => count === 1));
    assert.equal(await evaluate('document.querySelectorAll("a[href*=Resume i]").length'), 0);
    for (const section of ["#home", "#about"]) {
      assert.match(await query(section, (element) => element.innerText), /Résumé unavailable/i);
    }
    await click('#home a[href="#contact"]');
    await hash("contact");
    await until(() => query("#contact", (element) => Math.abs(element.getBoundingClientRect().top - 90) < 6));
    for (const id of navigation) {
      await click(`nav[aria-label="Primary"] a[aria-label="${id.toUpperCase()}"]`, { scroll: false });
      await hash(id);
    }
    await shot("navigation-desktop");
    const { currentIndex, entries } = await send("Page.getNavigationHistory");
    await send("Page.navigateToHistoryEntry", { entryId: entries[currentIndex - 1].id });
    await hash("projects");
    await load(`${base}?direct#skills`);
    await until(() => query("#skills h2", (element) => {
      const heading = element.getBoundingClientRect();
      const nav = document.querySelector('nav[aria-label="Primary"]').getBoundingClientRect();
      return heading.top >= nav.bottom && heading.bottom < innerHeight / 2;
    }));
    await shot("navigation-direct-skills");
    await send("Page.reload");
    await until(() => query("#skills", (element) => element && element.getBoundingClientRect().top >= 80));
    await hash("skills");
    await key("PageDown");
    await until(() => query("#skills", (element) => element.getBoundingClientRect().top < -150));
    return destinations;
  });

  await check("bundled assets resolve and missing paths return 404", async () => {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    const html = await response.text();
    const assets = [
      [html.match(/src="([^"]+\.js)"/)?.[1], /javascript/],
      [html.match(/href="([^"]+\.css)"/)?.[1], /text\/css/],
      ["/favicon.svg", /image\/svg\+xml/],
    ];
    for (const [path, contentType] of assets) {
      assert.ok(path);
      const asset = await fetch(new URL(path, base));
      assert.equal(asset.status, 200);
      assert.match(asset.headers.get("content-type"), contentType);
      assert.ok((await asset.arrayBuffer()).byteLength);
    }
    assert.equal((await fetch(new URL("missing-page", base))).status, 404);
    return assets.map(([path]) => path);
  });

  await check("reduced-motion navigation retains immediate contact access", async () => {
    await browser.viewport(390, 844, true);
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    try {
      await load(`${base}?reduced-motion`);
      assert.equal(await evaluate('getComputedStyle(document.documentElement).scrollBehavior'), "auto");
      await click('#home a[href="#contact"]', { scroll: false });
      await hash("contact");
      await until(() => query("#contact", (element) => Math.abs(element.getBoundingClientRect().top - 90) < 6));
    } finally {
      await send("Emulation.setEmulatedMedia", { features: [] });
    }
  });

  await check("touch navigation, Escape and scrollable landscape menu", async () => {
    for (const [width, height] of [[390, 844], [844, 390]]) {
      await browser.viewport(width, height, true);
      await load(`${base}?navigation=${width}`);
      await delay(650);
      assert.equal(await query("#nv-menu", (element) => element.inert), true);
      await click(menu, { scroll: false });
      await until(() => query(menu, (element) => element.getAttribute("aria-expanded") === "true"));
      await delay(450);
      await shot(`navigation-open-${width}x${height}`);
      await click('#nv-menu a[href="#contact"]');
      await hash("contact");
      assert.equal(await query("#nv-menu", (element) => element.inert), true);
      await click(menu, { scroll: false });
      await focus(menu);
      await key("Escape");
      assert.equal(await query(menu, (element) => element.getAttribute("aria-expanded")), "false");
      assert.equal(await query(menu, isFocused), true);
    }
  });

  await check("matrix filter and technology inspection", async () => {
    await browser.viewport(1920, 1080);
    await load(`${base}?matrix#skills`);
    const filters = '[aria-label="Filter skills by group"] button';
    await click(`${filters}:nth-child(2)`);
    assert.match(await query(`${filters}[aria-pressed=true]`, (element) => element.textContent), /BACKEND/);
    await click(`${filters}:first-child`);
    const chip = await evaluate(`[...document.querySelectorAll('[aria-label="All skills"] button')].findIndex(element => element.textContent.includes("LangChain")) + 1`);
    assert.ok(chip > 0);
    await click(`[aria-label="All skills"] button:nth-child(${chip})`);
    assert.match(await query('[aria-label^="3D skill map"] [aria-pressed=true]', (element) => element.getAttribute("aria-label")), /LangChain/);
    await jump("skills");
    await shot("matrix-selected-desktop");
  });

  await check("four deck layouts, native card activation and inspector focus", async () => {
    await browser.viewport(1920, 1080);
    await load(`${base}?deck#projects`);
    await until(() => query(card, (element) => !element.disabled));
    await delay(1200);
    await click(`${card}[tabindex="0"]`);
    assert.equal(await query(layoutButton("FAN"), (element) => element.getAttribute("aria-pressed")), "true");
    for (const label of deckDisplays) {
      await click(layoutButton(label));
      assert.equal(await query(layoutButton(label), (element) => element.getAttribute("aria-pressed")), "true");
      await delay(1000);
      assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(card)}).length`), 6);
      await jump("projects");
      await shot(`deck-${label.toLowerCase()}-desktop`);
      if (label === "GRID") {
        await click(card);
        await until(() => query(modalClose, isFocused));
        await key("Escape");
        await until(() => query(modal, (element) => !element));
      }
    }
    await click(layoutButton("FAN"));
    await delay(1000);
    const focusedCard = `${card}[tabindex="0"]`;
    await focus(focusedCard);
    await key(" ");
    const record = await query(modal, (element) => element?.getAttribute("aria-label"));
    assert.ok(record);
    assert.equal(await query(modalClose, isFocused), true);
    await key("ArrowRight");
    assert.notEqual(await query(modal, (element) => element.getAttribute("aria-label")), record);
    assert.equal(await query(modalClose, isFocused), true);
    await key("Tab", 8);
    assert.equal(await query(modal, (element) => element.contains(document.activeElement)), true);
    await key("Enter");
    assert.equal(await query(modal, (element) => element.contains(document.activeElement)), true);
    assert.equal(await evaluate('new Set([...document.querySelectorAll("[id]")].map(e => e.id)).size === document.querySelectorAll("[id]").length'), true);
    await shot("project-inspector-keyboard");
    await key("Escape");
    assert.equal(await query(modal, (element) => !!element), false);
    assert.equal(await query(focusedCard, isFocused), true);
    await focus(focusedCard);
    await key("Enter");
    await delay(500);
    await click(modalClose);
    assert.equal(await query(modal, (element) => !!element), false);
  });

  await check("mobile Ring hit target and front card touch", async () => {
    await browser.viewport(390, 844, true);
    await load(`${base}?ring#projects`);
    await jump("projects");
    await until(() => query(card, (element) => !element.disabled));
    await delay(1200);
    const target = await click(layoutButton("RING"));
    assert.equal(await query(layoutButton("RING"), (element) => element.getAttribute("aria-pressed")), "true");
    await delay(1000);
    await shot("deck-ring-touch");
    await click('#projects button[aria-label="Next card"]');
    await delay(1050);
    const front = await query(`${card}[tabindex="0"]`, (element) => element.getAttribute("aria-label"));
    await click(`button[aria-label=${JSON.stringify(front)}]`);
    assert.ok(await query(modal, (element) => !!element));
    await delay(500);
    await click(modalClose);
    return target;
  });

  await check("SYS modal on desktop and mobile", async () => {
    for (const [width, height, touch] of [[1920, 1080, false], [390, 844, true]]) {
      await browser.viewport(width, height, touch);
      await load(`${base}?sys=${width}`);
      await delay(650);
      if (touch) {
        await click(menu);
        await delay(450);
      }
      const trigger = touch ? `#nv-menu ${sys}` : `nav > div:first-child ${sys}`;
      await focus(trigger);
      await key("Enter");
      await until(() => query(modalClose, isFocused));
      await key("Tab");
      assert.equal(await query(modalClose, isFocused), true);
      await shot(`system-status-${width}x${height}`);
      await key("Escape");
      await until(() => query(trigger, isFocused));
      if (touch) assert.equal(await query(menu, (element) => element.getAttribute("aria-expanded")), "true");
      await click(trigger, { scroll: false });
      await click(modalClose);
      assert.equal(await query(modal, (element) => !!element), false);
    }
  });

  const fillDraft = async () => {
    await evaluate(`Object.entries(${JSON.stringify(draft)}).forEach(([name, value]) => {
      const input = document.getElementById("sc-" + name);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })`);
  };
  const readMessage = () => query("#sc-message", (element) => element.value);

  await check("email draft validation, handoff and editing on desktop and mobile", async () => {
    for (const [width, height, touch] of [[1920, 1080, false], [390, 844, true]]) {
      await browser.viewport(width, height, touch);
      await load(`${base}?contact=${width}#contact`);
      const directAddress = await query('#contact form a[href^="mailto:"]', (element) => element.href);
      assert.equal(directAddress, await query('#about a[href^="mailto:"]', (element) => element.href));
      assert.equal(await query('#contact form a[href^="mailto:"]', (element) => element.textContent), directAddress.slice(7));
      assert.ok(await query(mailLink, (element) => element.parentElement.parentElement.inert));
      await click(submit);
      assert.deepEqual(await evaluate('[...document.querySelectorAll("#contact [aria-invalid=true]")].map(el => el.name)'), ["name", "email", "message"]);
      assert.equal(await query("#sc-name", isFocused), true);
      await shot(`contact-validation-${width}`);
      await fillDraft();
      await click(submit);
      await until(() => query(form, (element) => element.inert));
      assert.equal(await query(mailLink, isFocused), true);
      const link = new URL(await query(mailLink, (element) => element.href));
      assert.equal(`${link.protocol}${link.pathname}`, directAddress);
      assert.deepEqual([...link.searchParams.keys()], ["subject", "body"]);
      assert.equal(link.searchParams.get("subject"), "PRATUL.DEV inquiry");
      assert.equal(link.searchParams.get("body"), `Name: ${draft.name}\r\nReply email: ${draft.email}\r\n\r\n${draft.message.replaceAll("\n", "\r\n")}`);

      await query(mailLink, (element) => {
        element.addEventListener("click", (event) => {
          // Observe native link activation without handing a synthetic draft to the OS.
          window.mailLinkActivated = { href: element.href, trusted: event.isTrusted };
          event.preventDefault();
        }, { once: true });
      });
      await delay(1000);
      await shot(`contact-draft-ready-${width}`);
      if (touch) await click(mailLink);
      else await key("Enter");
      assert.deepEqual(await evaluate("window.mailLinkActivated"), { href: link.href, trusted: true });
      await click(editDraft);
      await until(() => query(form, (element) => !element.inert));
      assert.equal(await query("#sc-name", isFocused), true);
      assert.equal(await readMessage(), draft.message);
      assert.deepEqual(await evaluate('performance.getEntriesByType("resource").filter(({ initiatorType }) => ["fetch", "xmlhttprequest", "beacon"].includes(initiatorType)).map(({ name }) => name)'), []);
    }
  });

  await check("matched local loading samples", async () => {
    const sources = [["after", base]];
    if (process.env.PORTFOLIO_BASELINE_URL) {
      const baseline = new URL(process.env.PORTFOLIO_BASELINE_URL);
      assert.equal(baseline.hostname, "127.0.0.1");
      sources.unshift(["before", baseline.href]);
      await browser.viewport(430, 932, true);
      await load(`${baseline.href}?viewport=430`);
      await delay(650);
      await shot("baseline-hero-430x932");
    }
    for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
      await browser.viewport(width, height, touch);
      for (const [buildName, origin] of sources) {
        for (let index = 0; index < 3; index++) {
          await load(`${origin}?timing=${index}-${width}`);
          await delay(2000);
          const { lcp, cls } = await evaluate("window.sample");
          report.performance.push({ build: buildName, width, height, dpr: touch ? 2 : 1, lcpMs: lcp, cls });
        }
      }
    }
    return report.performance;
  });

  await check("no application exceptions observed", () => {
    assert.deepEqual(browser.exceptions, []);
    assert.deepEqual(browser.consoleErrors, []);
    assert.deepEqual(browser.resourceErrors.filter(({ url }) => url?.startsWith(base)), []);
  });
});
