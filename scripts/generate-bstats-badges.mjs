import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const OUTPUT_ROOT = process.env.BADGE_OUTPUT_DIR || ".";

const BSTATS_API = "https://bstats.org/api/v1";

const CHART_DAYS = 7;

const INTEGRATION_BADGES = Object.freeze({
  discord: { key: "discord", chartId: "discord_integration", label: "Discord", color: "#5865f2" },
  telegram: { key: "telegram", chartId: "telegram_integration", label: "Telegram", color: "#229ed9" }
});

const PAPER_COLORS = Object.freeze({
  servers: "#22c55e",
  players: "#3b82f6",
  recordServers: "#f97316",
  recordPlayers: "#ec4899"
});

const DARK = Object.freeze({
  background: "#18181b",
  label: "#ffffff",
  panel: "#20232a",
  grid: "#343946",
  verticalGrid: "#292e3a",
  axis: "#4b5563",
  tick: "#a1a1aa",
  text: "#f4f4f5",
  servers: "#38bdf8",
  serverBorder: "#7dd3fc",
  players: "#fb7185",
  playerBorder: "#fecdd3",
  areaTop: "#fb7185",
  areaBottom: "#ef4444"
});

const LIGHT = Object.freeze({
  background: "#e5e7eb",
  label: "#172033",
  panel: "#f3f4f6",
  grid: "#b8c1ce",
  verticalGrid: "#cdd4de",
  axis: "#64748b",
  tick: "#475569",
  text: "#172033",
  servers: "#075985",
  serverBorder: "#0c4a6e",
  players: "#be123c",
  playerBorder: "#881337",
  areaTop: "#fda4af",
  areaBottom: "#fda4af"
});

// Keep the white value text legible on each light-theme badge accent.
const LIGHT_ACCENTS = new Map([
  [PAPER_COLORS.servers, "#166534"],
  [PAPER_COLORS.players, "#1d4ed8"],
  [PAPER_COLORS.recordServers, "#9a3412"],
  [PAPER_COLORS.recordPlayers, "#be185d"],
  ["#8b5cf6", "#6d28d9"],
  ["#06b6d4", "#0e7490"],
  [INTEGRATION_BADGES.discord.color, "#4338ca"],
  [INTEGRATION_BADGES.telegram.color, "#0369a1"]
]);

const PROJECTS = [
  {
    slug: "corechatx",
    displayName: "CoreChatX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 32163,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreChatX-paper",
        integrations: [INTEGRATION_BADGES.discord, INTEGRATION_BADGES.telegram],
        minimumRecords: {
          servers: 5,
          players: 69
        },
        colors: PAPER_COLORS
      },
      {
        key: "velocity",
        label: "Velocity",
        pluginId: 32164,
        bstatsUrl: "https://bstats.org/plugin/velocity/CoreChatX-velocity",
        integrations: [INTEGRATION_BADGES.discord],
        minimumRecords: {
          servers: 1,
          players: 69
        },
        colors: {
          servers: "#8b5cf6",
          players: "#06b6d4",
          recordServers: "#f97316",
          recordPlayers: "#ec4899"
        }
      }
    ]
  },
  {
    slug: "corearmorx",
    displayName: "CoreArmorX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 33070,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreArmorX",
        colors: PAPER_COLORS
      }
    ]
  },
  {
    slug: "coretoolsx",
    displayName: "CoreToolsX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 33071,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreToolsX",
        colors: PAPER_COLORS
      }
    ]
  },
  {
    slug: "coreextractionx",
    displayName: "CoreExtractionX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 33072,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreExtractionX",
        colors: PAPER_COLORS
      }
    ]
  },
  {
    slug: "corecasex",
    displayName: "CoreCaseX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 33073,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreCaseX",
        colors: PAPER_COLORS
      }
    ]
  },
  {
    slug: "corestructuresx",
    displayName: "CoreStructuresX",
    platforms: [
      {
        key: "paper",
        label: "Paper/Purpur",
        pluginId: 33074,
        bstatsUrl: "https://bstats.org/plugin/bukkit/CoreStructuresX",
        colors: PAPER_COLORS
      }
    ]
  }
];

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Builds the static Pages catalogue, including configured integration badges, from project definitions. */
function createIndexHtml(projects) {
  const projectSections = projects
    .map((project) => {
      const platformSections = project.platforms
        .map((platform) => {
          const basePath = `./${project.slug}/${platform.key}`;
          const safeProjectName = escapeXml(project.displayName);
          const safePlatformLabel = escapeXml(platform.label);
          const safeBstatsUrl = escapeXml(platform.bstatsUrl);
          // Link only integration artifacts configured for this specific platform.
          const integrationImages = (platform.integrations ?? []).map((integration) =>
            `<img src="${basePath}-${escapeXml(integration.key)}.svg" alt="${safeProjectName} ${safePlatformLabel} ${escapeXml(integration.label)} Servers" title="Servers with ${escapeXml(integration.label)} enabled; N/A means data is unavailable">`
          ).join("\n              ");

          return `
          <article class="platform">
            <div class="platform-heading">
              <h3>${safePlatformLabel}</h3>
              <a href="${safeBstatsUrl}">Open on bStats</a>
            </div>
            <div class="badges">
              <img src="${basePath}-servers.svg" alt="${safeProjectName} ${safePlatformLabel} Servers">
              <img src="${basePath}-players.svg" alt="${safeProjectName} ${safePlatformLabel} Players">
              <img src="${basePath}-record-servers.svg" alt="${safeProjectName} ${safePlatformLabel} Record Servers">
              <img src="${basePath}-record-players.svg" alt="${safeProjectName} ${safePlatformLabel} Record Players">
              ${integrationImages}
            </div>
            <img class="chart" src="${basePath}-chart.svg" alt="${safeProjectName} ${safePlatformLabel} seven-day bStats chart">
          </article>`;
        })
        .join("");

      return `
      <section class="project">
        <h2>${escapeXml(project.displayName)}</h2>
        ${platformSections}
      </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Static SVG badges and seven-day bStats charts for the CoreX plugin family.">
  <title>CoreX bStats Badges</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background: #0f1117;
      color: #f4f4f5;
    }

    main {
      width: min(1120px, calc(100% - 32px));
      margin: 0 auto;
      padding: 40px 0 64px;
    }

    h1,
    h2,
    h3 {
      margin-top: 0;
    }

    .project {
      margin-top: 32px;
      padding: 24px;
      border: 1px solid #343946;
      border-radius: 12px;
      background: #18181b;
    }

    .platform + .platform {
      margin-top: 28px;
      padding-top: 28px;
      border-top: 1px solid #343946;
    }

    .platform-heading {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }

    a {
      color: #7dd3fc;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 16px 0;
    }

    .badges img {
      height: 28px;
      max-width: 100%;
    }

    .chart {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 8px;
    }
  </style>
</head>
<body>
  <main>
    <h1>CoreX bStats Badges</h1>
    <p>Static SVG badges and seven-day usage charts generated from the public bStats API.</p>
    <p>Every SVG also comes in <a href="./dark/corechatx/paper-chart.svg">dark</a> and
      <a href="./light/corechatx/paper-chart.svg">light</a>. Insert <code>dark/</code> or
      <code>light/</code> before the project folder. Original links keep the dark theme.</p>
    ${projectSections}
  </main>
</body>
</html>
`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeTimestamp(value) {
  const number = toFiniteNumber(value);

  if (number === null) {
    return null;
  }

  // bStats usually returns millisecond timestamps.
  // This keeps the script safe if an endpoint ever returns seconds instead.
  if (number > 0 && number < 1_000_000_000_000) {
    return number * 1000;
  }

  return number;
}

async function fetchJson(url) {
  const maxAttempts = 5;
  const baseDelayMs = 2_000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response;

    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "CoreX-bStats-badge-generator"
        }
      });
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }

      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      console.warn(
        `Network error while fetching ${url}: ${error.message}. Retrying in ${delayMs / 1000}s (${attempt}/${maxAttempts})...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }

    if (response.ok) {
      return response.json();
    }

    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === maxAttempts) {
      throw new Error(`HTTP ${response.status} while fetching ${url}`);
    }

    const delayMs = baseDelayMs * 2 ** (attempt - 1);
    console.warn(
      `HTTP ${response.status} while fetching ${url}. Retrying in ${delayMs / 1000}s (${attempt}/${maxAttempts})...`
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  throw new Error(`Failed to fetch ${url} after ${maxAttempts} attempts`);
}

function normalizeChartEntries(charts) {
  if (Array.isArray(charts)) {
    return charts.map((chart) => [
      String(chart.id ?? chart.chartId ?? chart.name ?? chart.title),
      chart
    ]);
  }

  return Object.entries(charts);
}

async function getChartValues(pluginId, wantedChartName) {
  const charts = await fetchJson(`${BSTATS_API}/plugins/${pluginId}/charts`);
  const chartEntries = normalizeChartEntries(charts);

  const normalizedWanted = wantedChartName.toLowerCase();

  const match = chartEntries.find(([chartId, chart]) => {
    const candidates = [
      chartId,
      chart.title,
      chart.name,
      chart.id,
      chart.chartId
    ]
      .filter(Boolean)
      .map((value) => String(value).toLowerCase());

    return candidates.includes(normalizedWanted);
  });

  if (!match) {
    const availableCharts = chartEntries
      .map(([chartId, chart]) => {
        const title = chart?.title ? ` (${chart.title})` : "";
        return `${chartId}${title}`;
      })
      .join(", ");

    throw new Error(
      `Chart "${wantedChartName}" not found for plugin ${pluginId}. Available charts: ${availableCharts}`
    );
  }

  const [chartId] = match;

  const rawData = await fetchJson(
    `${BSTATS_API}/plugins/${pluginId}/charts/${chartId}/data?maxElements=100000`
  );

  const points = rawData
    .map((point) => {
      const timestamp = normalizeTimestamp(point[0]);
      const value = toFiniteNumber(point[1]);

      if (timestamp === null || value === null) {
        return null;
      }

      return {
        timestamp,
        value
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (points.length === 0) {
    throw new Error(
      `No valid data points found for chart "${chartId}" of plugin ${pluginId}`
    );
  }

  return points;
}

/** Renders numeric metrics or an explicit N/A value using the existing badge layout. */
function createBadgeSvg(label, value, color, theme = DARK) {
  const normalizedLabel = label.toUpperCase();
  const normalizedValue = value === null ? "N/A" : formatNumber(value);

  const fontSize = 11;
  const letterSpacing = 1;
  const horizontalPadding = 16;
  const valueHorizontalPadding = 14;
  const height = 28;

  // Deliberately generous estimate to avoid clipping with uppercase bold text.
  const approxCharWidth = fontSize * 0.78;

  const labelWidth = Math.ceil(
    normalizedLabel.length * approxCharWidth +
      Math.max(0, normalizedLabel.length - 1) * letterSpacing +
      horizontalPadding * 2
  );

  const valueWidth = Math.ceil(
    normalizedValue.length * approxCharWidth +
      valueHorizontalPadding * 2
  );

  const width = labelWidth + valueWidth;

  const labelCenter = labelWidth / 2;
  const valueCenter = labelWidth + valueWidth / 2;

  const safeLabel = escapeXml(normalizedLabel);
  const safeValue = escapeXml(normalizedValue);
  const safeColor = escapeXml(color);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeLabel}: ${safeValue}">
  <title>${safeLabel}: ${safeValue}</title>

  <rect width="${width}" height="${height}" fill="${theme.background}"/>
  <rect x="${labelWidth}" width="${valueWidth}" height="${height}" fill="${safeColor}"/>

  <text
    x="${labelCenter}"
    y="50%"
    text-anchor="middle"
    dominant-baseline="middle"
    fill="${theme.label}"
    font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
    font-size="${fontSize}"
    font-weight="700"
    letter-spacing="${letterSpacing}"
  >${safeLabel}</text>

  <text
    x="${valueCenter}"
    y="50%"
    text-anchor="middle"
    dominant-baseline="middle"
    fill="#ffffff"
    font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
    font-size="${fontSize}"
    font-weight="700"
  >${safeValue}</text>
</svg>
`;
}

async function writeSvg(dirs, fileName, dark, light) {
  await Promise.all([
    writeFile(path.join(dirs.original, fileName), dark),
    writeFile(path.join(dirs.dark, fileName), dark),
    writeFile(path.join(dirs.light, fileName), light)
  ]);
  console.log(`Generated ${fileName} (original, dark, light)`);
}

function writeBadge(dirs, fileName, label, value, color) {
  return writeSvg(dirs, fileName,
    createBadgeSvg(label, value, color),
    createBadgeSvg(label, value, LIGHT_ACCENTS.get(color) ?? "#4b5563", LIGHT)
  );
}

/** Extracts configured adopters from bStats simple-pie counts without confusing missing data with zero. */
function parseIntegrationUsage(rawData) {
  if (!Array.isArray(rawData)) {
    throw new Error("Expected a bStats simple-pie array");
  }
  const categories = new Set(["Enabled", "Disabled", "Managed by Velocity"]);
  let enabledServers = 0;
  let reportedServers = 0;
  for (const entry of rawData) {
    if (!entry || !categories.has(entry.name) || !Number.isSafeInteger(entry.y) || entry.y < 0) {
      throw new Error("Invalid integration category or server count in bStats response");
    }
    reportedServers += entry.y;
    if (!Number.isSafeInteger(reportedServers)) {
      throw new Error("Integration server count exceeds the supported integer range");
    }
    if (entry.name === "Enabled") {
      enabledServers += entry.y;
    }
  }
  return reportedServers === 0
    ? { status: "no-data", enabledServers: null, reportedServers: 0 }
    : { status: "available", enabledServers, reportedServers };
}

/** Degrades optional custom-chart failures to unavailable while mandatory usage metrics remain strict. */
async function getIntegrationUsage(pluginId, chartId) {
  try {
    const rawData = await fetchJson(`${BSTATS_API}/plugins/${pluginId}/charts/${chartId}/data`);
    return parseIntegrationUsage(rawData);
  } catch (error) {
    console.warn(`Integration chart ${pluginId}/${chartId} unavailable: ${error.message}`);
    return { status: "unavailable", enabledServers: null, reportedServers: null, error: error.message };
  }
}

function filterRecentPoints(points, latestTimestamp, days) {
  const cutoff = latestTimestamp - days * 24 * 60 * 60 * 1000;
  const filtered = points.filter((point) => point.timestamp >= cutoff);

  // If the project is very new or the API returns sparse data, avoid an empty chart.
  return filtered.length >= 2 ? filtered : points;
}

function downsamplePoints(points, maxPoints = 220) {
  if (points.length <= maxPoints) {
    return points;
  }

  if (maxPoints < 3) {
    return points.slice(0, maxPoints);
  }

  const result = [points[0]];
  const bucketSize = (points.length - 2) / (maxPoints - 2);

  for (let i = 0; i < maxPoints - 2; i++) {
    const start = 1 + Math.floor(i * bucketSize);
    const end = 1 + Math.floor((i + 1) * bucketSize);
    const bucket = points.slice(start, Math.max(start + 1, end));

    const maxPoint = bucket.reduce((best, point) => {
      return point.value > best.value ? point : best;
    }, bucket[0]);

    result.push(maxPoint);
  }

  result.push(points.at(-1));

  return result.sort((a, b) => a.timestamp - b.timestamp);
}

function formatShortDate(timestamp) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric"
  }).format(new Date(timestamp));
}

function niceMaxValue(value) {
  if (value <= 10) {
    return 10;
  }

  if (value <= 50) {
    return Math.ceil(value / 10) * 10;
  }

  if (value <= 100) {
    return Math.ceil(value / 20) * 20;
  }

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;

  let niceNormalized;

  if (normalized <= 2) {
    niceNormalized = 2;
  } else if (normalized <= 5) {
    niceNormalized = 5;
  } else {
    niceNormalized = 10;
  }

  return niceNormalized * magnitude;
}

function createLinePath(points, xScale, yScale) {
  if (points.length === 0) {
    return "";
  }

  return points
    .map((point, index) => {
      const command = index === 0 ? "M" : "L";
      return `${command}${xScale(point.timestamp).toFixed(2)},${yScale(point.value).toFixed(2)}`;
    })
    .join(" ");
}

function createAreaPath(points, xScale, yScale, chartBottom) {
  if (points.length === 0) {
    return "";
  }

  const first = points[0];
  const last = points.at(-1);
  const linePath = createLinePath(points, xScale, yScale);

  return [
    `M${xScale(first.timestamp).toFixed(2)},${chartBottom.toFixed(2)}`,
    linePath.replace(/^M/, "L"),
    `L${xScale(last.timestamp).toFixed(2)},${chartBottom.toFixed(2)}`,
    "Z"
  ].join(" ");
}

function createChartSvg({
  title,
  serverPoints,
  playerPoints,
  currentServers,
  currentPlayers,
  recordServers,
  recordPlayers
}, theme = DARK) {
  const width = 980;
  const height = 390;

  const padding = {
    top: 58,
    right: 34,
    bottom: 104,
    left: 58
  };

  const chartLeft = padding.left;
  const chartRight = width - padding.right;
  const chartTop = padding.top;
  const chartBottom = height - padding.bottom;
  const chartWidth = chartRight - chartLeft;
  const chartHeight = chartBottom - chartTop;

  const sampledServers = downsamplePoints(serverPoints, 220);
  const sampledPlayers = downsamplePoints(playerPoints, 220);

  const allPoints = [...sampledServers, ...sampledPlayers];

  if (allPoints.length === 0) {
    throw new Error(`Cannot create chart "${title}" without data points`);
  }

  const minTimestamp = Math.min(...allPoints.map((point) => point.timestamp));
  const maxTimestamp = Math.max(...allPoints.map((point) => point.timestamp));

  const maxValueRaw = Math.max(1, ...allPoints.map((point) => point.value));
  const maxValue = niceMaxValue(maxValueRaw);

  const xScale = (timestamp) => {
    if (maxTimestamp === minTimestamp) {
      return chartLeft + chartWidth / 2;
    }

    return chartLeft + ((timestamp - minTimestamp) / (maxTimestamp - minTimestamp)) * chartWidth;
  };

  const yScale = (value) => {
    return chartBottom - (value / maxValue) * chartHeight;
  };

  const serverPath = createLinePath(sampledServers, xScale, yScale);
  const playerLinePath = createLinePath(sampledPlayers, xScale, yScale);
  const playerAreaPath = createAreaPath(sampledPlayers, xScale, yScale, chartBottom);

  const yTickCount = 4;
  const yGrid = Array.from({ length: yTickCount + 1 }, (_, index) => {
    const value = Math.round((maxValue / yTickCount) * index);
    const y = yScale(value);

    return `
      <line x1="${chartLeft}" y1="${y.toFixed(2)}" x2="${chartRight}" y2="${y.toFixed(2)}" stroke="${theme.grid}" stroke-width="1"/>
      <text
        x="${chartLeft - 12}"
        y="${(y + 4).toFixed(2)}"
        text-anchor="end"
        fill="${theme.tick}"
        font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
        font-size="12"
      >${value}</text>
    `;
  }).join("");

  const xTickCount = 5;
  const xGrid = Array.from({ length: xTickCount }, (_, index) => {
    const ratio = xTickCount === 1 ? 0 : index / (xTickCount - 1);
    const timestamp = minTimestamp + (maxTimestamp - minTimestamp) * ratio;
    const x = xScale(timestamp);

    return `
      <line x1="${x.toFixed(2)}" y1="${chartTop}" x2="${x.toFixed(2)}" y2="${chartBottom}" stroke="${theme.verticalGrid}" stroke-width="1"/>
      <text
        x="${x.toFixed(2)}"
        y="${chartBottom + 30}"
        text-anchor="middle"
        fill="${theme.tick}"
        font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
        font-size="12"
      >${escapeXml(formatShortDate(timestamp))}</text>
    `;
  }).join("");

  const safeTitle = escapeXml(title);
  const safeServers = escapeXml(formatNumber(currentServers));
  const safePlayers = escapeXml(formatNumber(currentPlayers));
  const safeRecordServers = escapeXml(formatNumber(recordServers));
  const safeRecordPlayers = escapeXml(formatNumber(recordPlayers));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeTitle} bStats chart">
  <title>${safeTitle} bStats chart</title>

  <defs>
    <linearGradient id="playersFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.areaTop}" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="${theme.areaBottom}" stop-opacity="0.28"/>
    </linearGradient>

    <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <clipPath id="chartClip">
      <rect x="${chartLeft}" y="${chartTop}" width="${chartWidth}" height="${chartHeight}"/>
    </clipPath>
  </defs>

  <rect width="${width}" height="${height}" fill="${theme.background}"/>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="${theme.panel}" stroke="${theme.grid}" stroke-width="1"/>

  <text
    x="${width / 2}"
    y="36"
    text-anchor="middle"
    fill="${theme.text}"
    font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
    font-size="22"
    font-weight="700"
  >${safeTitle}</text>

  <g>
    ${yGrid}
    ${xGrid}
  </g>

  <g clip-path="url(#chartClip)">
    <path d="${playerAreaPath}" fill="url(#playersFill)"/>
    <path d="${playerLinePath}" fill="none" stroke="${theme.players}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>

    <path d="${serverPath}" fill="none" stroke="${theme.servers}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" filter="url(#softGlow)"/>
  </g>

  <rect x="${chartLeft}" y="${chartTop}" width="${chartWidth}" height="${chartHeight}" fill="none" stroke="${theme.axis}" stroke-width="1"/>

  <g transform="translate(${width / 2 - 205}, ${height - 50})">
    <circle cx="0" cy="0" r="8" fill="${theme.servers}" stroke="${theme.serverBorder}" stroke-width="2"/>
    <text
      x="16"
      y="4"
      fill="${theme.text}"
      font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
      font-size="13"
      font-weight="700"
    >${safeServers} Servers</text>

    <circle cx="150" cy="0" r="8" fill="${theme.players}" stroke="${theme.playerBorder}" stroke-width="2"/>
    <text
      x="166"
      y="4"
      fill="${theme.text}"
      font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
      font-size="13"
      font-weight="700"
    >${safePlayers} Players</text>

    <text
      x="0"
      y="30"
      fill="${theme.tick}"
      font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
      font-size="12"
      font-weight="700"
    >Record:</text>

    <circle cx="76" cy="26" r="6" fill="${theme.servers}" stroke="${theme.serverBorder}" stroke-width="1.5"/>
    <text
      x="90"
      y="30"
      fill="${theme.text}"
      font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
      font-size="12"
      font-weight="700"
    >${safeRecordServers} Servers</text>

    <circle cx="224" cy="26" r="6" fill="${theme.players}" stroke="${theme.playerBorder}" stroke-width="1.5"/>
    <text
      x="238"
      y="30"
      fill="${theme.text}"
      font-family="Verdana, Geneva, DejaVu Sans, sans-serif"
      font-size="12"
      font-weight="700"
    >${safeRecordPlayers} Players</text>
  </g>
</svg>
`;
}

function writeChart(dirs, fileName, chartOptions) {
  return writeSvg(dirs, fileName,
    createChartSvg(chartOptions),
    createChartSvg(chartOptions, LIGHT)
  );
}

/** Writes one project's usage and optional integration artifacts into the selected output root. */
async function generateProject(project, outputRoot = OUTPUT_ROOT) {
  const dirs = {
    original: path.join(outputRoot, project.slug),
    dark: path.join(outputRoot, "dark", project.slug),
    light: path.join(outputRoot, "light", project.slug)
  };
  await Promise.all(Object.values(dirs).map(dir => mkdir(dir, { recursive: true })));

  const summary = {
    project: project.displayName,
    slug: project.slug,
    generatedAt: new Date().toISOString(),
    chartDays: CHART_DAYS,
    platforms: {}
  };

  for (const platform of project.platforms) {
    console.log("");
    console.log(`Fetching bStats data for ${project.displayName} / ${platform.label}...`);

    const serverPoints = await getChartValues(platform.pluginId, "Servers");
    const playerPoints = await getChartValues(platform.pluginId, "Players");

    const currentServers = serverPoints.at(-1).value;
    const currentPlayers = playerPoints.at(-1).value;

    const apiRecordServers = Math.max(
      0,
      ...serverPoints.map((point) => point.value)
    );

    const apiRecordPlayers = Math.max(
      0,
      ...playerPoints.map((point) => point.value)
    );

    const minimumRecordServers = platform.minimumRecords?.servers ?? null;
    const minimumRecordPlayers = platform.minimumRecords?.players ?? null;

    const recordServers = Math.max(
      apiRecordServers,
      minimumRecordServers ?? 0
    );

    const recordPlayers = Math.max(
      apiRecordPlayers,
      minimumRecordPlayers ?? 0
    );

    const latestTimestamp = Math.max(
      serverPoints.at(-1).timestamp,
      playerPoints.at(-1).timestamp
    );

    const chartServerPoints = filterRecentPoints(
      serverPoints,
      latestTimestamp,
      CHART_DAYS
    );

    const chartPlayerPoints = filterRecentPoints(
      playerPoints,
      latestTimestamp,
      CHART_DAYS
    );

    const latestServerPoint = new Date(serverPoints.at(-1).timestamp).toISOString();
    const latestPlayerPoint = new Date(playerPoints.at(-1).timestamp).toISOString();

    console.log(`${project.displayName} / ${platform.label}`);
    console.log(`Current servers: ${currentServers}`);
    console.log(`Current players: ${currentPlayers}`);
    console.log(`API record servers: ${apiRecordServers}`);
    console.log(`API record players: ${apiRecordPlayers}`);
    console.log(`Minimum record servers: ${minimumRecordServers}`);
    console.log(`Minimum record players: ${minimumRecordPlayers}`);
    console.log(`Final record servers: ${recordServers}`);
    console.log(`Final record players: ${recordPlayers}`);
    console.log(`Latest server point: ${latestServerPoint}`);
    console.log(`Latest player point: ${latestPlayerPoint}`);
    console.log(`Chart server points: ${chartServerPoints.length}`);
    console.log(`Chart player points: ${chartPlayerPoints.length}`);

    summary.platforms[platform.key] = {
      label: platform.label,
      pluginId: platform.pluginId,
      bstatsUrl: platform.bstatsUrl,
      files: {
        serversBadge: `${platform.key}-servers.svg`,
        playersBadge: `${platform.key}-players.svg`,
        recordServersBadge: `${platform.key}-record-servers.svg`,
        recordPlayersBadge: `${platform.key}-record-players.svg`,
        chart: `${platform.key}-chart.svg`
      },
      servers: {
        current: currentServers,
        apiRecord: apiRecordServers,
        minimumRecord: minimumRecordServers,
        record: recordServers,
        latestPoint: latestServerPoint
      },
      players: {
        current: currentPlayers,
        apiRecord: apiRecordPlayers,
        minimumRecord: minimumRecordPlayers,
        record: recordPlayers,
        latestPoint: latestPlayerPoint
      },
      chart: {
        days: CHART_DAYS,
        serverPoints: chartServerPoints.length,
        playerPoints: chartPlayerPoints.length
      }
    };

    if (platform.integrations?.length) {
      const platformSummary = summary.platforms[platform.key];
      platformSummary.integrations = {};
      for (const integration of platform.integrations) {
        const usage = await getIntegrationUsage(platform.pluginId, integration.chartId);
        const fileName = `${platform.key}-${integration.key}.svg`;
        platformSummary.files[`${integration.key}Badge`] = fileName;
        platformSummary.integrations[integration.key] = { chartId: integration.chartId, ...usage };
        await writeBadge(
          dirs,
          fileName,
          `${platform.label} ${integration.label} Servers`,
          usage.enabledServers,
          usage.enabledServers === null ? "#6b7280" : integration.color
        );
      }
    }

    await writeBadge(
      dirs,
      `${platform.key}-servers.svg`,
      `${platform.label} Servers`,
      currentServers,
      platform.colors.servers
    );

    await writeBadge(
      dirs,
      `${platform.key}-players.svg`,
      `${platform.label} Players`,
      currentPlayers,
      platform.colors.players
    );

    await writeBadge(
      dirs,
      `${platform.key}-record-servers.svg`,
      `${platform.label} Record Servers`,
      recordServers,
      platform.colors.recordServers
    );

    await writeBadge(
      dirs,
      `${platform.key}-record-players.svg`,
      `${platform.label} Record Players`,
      recordPlayers,
      platform.colors.recordPlayers
    );

    await writeChart(
      dirs,
      `${platform.key}-chart.svg`,
      {
        title: `${project.displayName} ${platform.label}`,
        serverPoints: chartServerPoints,
        playerPoints: chartPlayerPoints,
        currentServers,
        currentPlayers,
        recordServers,
        recordPlayers
      }
    );
  }

  await writeFile(
    path.join(dirs.original, "bstats-summary.json"),
    JSON.stringify(summary, null, 2),
    "utf8"
  );

  console.log("");
  console.log(`Generated summary for ${project.displayName}.`);
}

/** Generates every configured project artifact and the public Pages catalogue. */
async function main() {
  await mkdir(OUTPUT_ROOT, { recursive: true });

  for (const project of PROJECTS) {
    await generateProject(project);
  }

  await writeFile(
    path.join(OUTPUT_ROOT, "index.html"),
    createIndexHtml(PROJECTS),
    "utf8"
  );

  console.log("");
  console.log(`Generated ${path.join(OUTPUT_ROOT, "index.html")}.`);
  console.log("All bStats badges and charts generated successfully.");
}

export { PROJECTS, createBadgeSvg, createIndexHtml, generateProject, getIntegrationUsage, parseIntegrationUsage };

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  // Keep CLI failures visible while allowing isolated imports for offline regression tests.
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
