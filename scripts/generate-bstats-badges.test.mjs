import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  PROJECTS,
  createBadgeSvg,
  createIndexHtml,
  generateProject,
  getIntegrationUsage,
  parseIntegrationUsage
} from "./generate-bstats-badges.mjs";

/** Counts enabled integrations without adding disabled or proxy-managed backend instances. */
test("counts only Enabled and distinguishes a measured zero from missing data", () => {
  assert.deepEqual(parseIntegrationUsage([
    { name: "Enabled", y: 4 },
    { name: "Disabled", y: 8 },
    { name: "Managed by Velocity", y: 12 }
  ]), { status: "available", enabledServers: 4, reportedServers: 24 });
  assert.deepEqual(parseIntegrationUsage([{ name: "Disabled", y: 7 }]), {
    status: "available", enabledServers: 0, reportedServers: 7
  });
  assert.deepEqual(parseIntegrationUsage([]), {
    status: "no-data", enabledServers: null, reportedServers: 0
  });
  assert.deepEqual(parseIntegrationUsage([{ name: "Enabled", y: 0 }]), {
    status: "no-data", enabledServers: null, reportedServers: 0
  });
});

/** Rejects incompatible or malformed API values instead of publishing a fabricated zero. */
test("rejects invalid category counts and unknown categories", () => {
  for (const payload of [
    null, {}, [["Enabled", 4]], [{ name: "Enabled", y: "4" }],
    [{ name: "Enabled", y: -1 }], [{ name: "Enabled", y: 0.5 }],
    [{ name: "Enabled", y: null }], [{ name: "unknown", y: 3 }]
  ]) {
    assert.throws(() => parseIntegrationUsage(payload));
  }
});

/** Keeps an unregistered custom chart optional without suppressing mandatory server/player failures. */
test("returns unavailable for a missing custom chart", async (context) => {
  const urls = [];
  // Simulate the public API's not-found response without retry delays or external traffic.
  context.mock.method(globalThis, "fetch", async (url) => {
    urls.push(String(url));
    return new Response("Not found", { status: 404 });
  });
  context.mock.method(console, "warn", () => {});
  const usage = await getIntegrationUsage(32163, "discord_integration");
  assert.equal(usage.status, "unavailable");
  assert.equal(usage.enabledServers, null);
  assert.equal(usage.reportedServers, null);
  assert.match(usage.error, /404/);
  assert.deepEqual(urls, ["https://bstats.org/api/v1/plugins/32163/charts/discord_integration/data"]);
});

/** Renders unavailable metrics explicitly while retaining ordinary numeric badge formatting. */
test("renders N/A and numeric zero as different badge values", () => {
  assert.match(createBadgeSvg("Discord servers", null, "#5865f2"), /DISCORD SERVERS: N\/A/);
  assert.match(createBadgeSvg("Discord servers", 0, "#5865f2"), /DISCORD SERVERS: 0/);
  assert.match(createBadgeSvg("Discord servers", 1234, "#5865f2"), /DISCORD SERVERS: 1,234/);
});

function contrast(a, b) {
  function luminance(hex) {
    const [r, g, blue] = hex.slice(1).match(/../g).map(pair => {
      const c = parseInt(pair, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  }
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

async function checkThemes(directory, project) {
  const read = (theme, name) => readFile(path.join(directory, theme, project.slug, name), "utf8");
  const names = project.platforms.flatMap(({ key, integrations = [] }) =>
    ["servers", "players", "record-servers", "record-players", "chart", ...integrations.map(i => i.key)]
      .map(suffix => `${key}-${suffix}.svg`)
  ).sort();
  for (const theme of ["", "dark", "light"]) {
    const files = await readdir(path.join(directory, theme, project.slug));
    assert.deepEqual(files.sort(), theme ? names : ["bstats-summary.json", ...names].sort());
  }
  for (const name of names) {
    const original = await read("", name);
    const light = await read("light", name);
    assert.equal(await read("dark", name), original);
    assert.match(original, /fill="#18181b"/);
    assert.match(light, /fill="#e5e7eb"/);
    // Only paint attributes may change, including inside the chart gradient.
    const normalize = svg => svg.replace(/(fill|stroke|stop-color)="#[a-f0-9]{6}"/g, '$1="color"');
    assert.equal(normalize(light), normalize(original));
    const fills = tag => Array.from(
      light.matchAll(new RegExp(`<${tag}\\s[^>]*?fill="(#[a-f0-9]{6})"`, "g")), m => m[1]
    );
    const backgrounds = fills("rect");
    const chart = name.endsWith("-chart.svg");
    assert.ok(fills("text").length >= 2);
    fills("text").forEach((color, i) => {
      assert.ok(contrast(color, backgrounds[chart ? 1 : i]) >= 4.5, name);
    });
    if (chart) {
      assert.equal(backgrounds[1], "#f3f4f6");
      for (const [, color] of light.matchAll(/<(?:path|rect) [^>]*fill="none" stroke="(#[a-f0-9]{6})"/g)) {
        assert.ok(contrast(color, backgrounds[1]) >= 3, name);
      }
    }
  }
}

/** Generates all project artifacts from deterministic public-API fixtures. */
test("mirrors every SVG in both themes without duplicating requests or summaries", async (context) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "corex-badges-test-"));
  // Delete only the newly created, verified task-owned temporary output directory.
  context.after(async () => {
    assert.equal(path.dirname(directory), os.tmpdir());
    assert.ok(path.basename(directory).startsWith("corex-badges-test-"));
    await rm(directory, { recursive: true, force: true });
  });
  let requests = 0;
  // Route each public endpoint to a local fixture; unexpected requests are test failures.
  context.mock.method(globalThis, "fetch", async (url) => {
    requests++;
    const pathname = new URL(url).pathname;
    if (pathname.endsWith("/charts")) {
      return Response.json({ servers: { title: "Servers" }, players: { title: "Players" } });
    }
    if (/\/charts\/(servers|players)\/data$/.test(pathname)) {
      return Response.json([[1_790_000_000_000, 2], [1_790_001_800_000, 3]]);
    }
    if (pathname.endsWith("/discord_integration/data")) {
      return Response.json([{ name: "Enabled", y: 4 }, { name: "Managed by Velocity", y: 9 }]);
    }
    if (pathname.endsWith("/telegram_integration/data")) {
      return Response.json([]);
    }
    throw new Error(`Unexpected fixture URL: ${url}`);
  });
  context.mock.method(console, "log", () => {});
  for (const project of PROJECTS) {
    await generateProject(project, directory);
    await checkThemes(directory, project);
  }
  // Two chart lookups and two data requests per platform, plus each configured integration.
  const platforms = PROJECTS.flatMap(project => project.platforms);
  assert.equal(requests, platforms.reduce((n, p) => n + 4 + (p.integrations?.length ?? 0), 0));
  assert.ok(PROJECTS.some(project => project.slug === "corecasex"));
  const files = await readdir(path.join(directory, "corechatx"));
  assert.equal(files.length, 14);
  for (const name of ["paper-discord.svg", "paper-telegram.svg", "velocity-discord.svg"]) {
    assert.ok(files.includes(name));
  }
  assert.ok(!files.includes("velocity-telegram.svg"));
  assert.match(await readFile(path.join(directory, "corechatx/paper-discord.svg"), "utf8"), /DISCORD SERVERS: 4/);
  assert.match(await readFile(path.join(directory, "corechatx/paper-telegram.svg"), "utf8"), /TELEGRAM SERVERS: N\/A/);
  const summary = JSON.parse(await readFile(path.join(directory, "corechatx/bstats-summary.json"), "utf8"));
  assert.equal(summary.platforms.paper.servers.current, 3);
  assert.equal(summary.platforms.paper.servers.record, 5);
  assert.equal(summary.platforms.paper.integrations.discord.enabledServers, 4);
  assert.equal(summary.platforms.paper.integrations.telegram.status, "no-data");
  assert.equal(summary.platforms.paper.files.discordBadge, "paper-discord.svg");
  assert.equal(summary.platforms.velocity.integrations.discord.chartId, "discord_integration");
  const html = createIndexHtml(PROJECTS);
  assert.match(html, /corechatx\/paper-discord\.svg/);
  assert.match(html, /corechatx\/paper-telegram\.svg/);
  assert.match(html, /corechatx\/velocity-discord\.svg/);
  assert.doesNotMatch(html, /velocity-telegram\.svg|corearmorx\/paper-discord\.svg/);
});
