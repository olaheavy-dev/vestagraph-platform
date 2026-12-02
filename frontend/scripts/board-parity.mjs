// Board parity check (board-parity plan, Task 9): shoots each saved design board next to the built page, and counts what each
// page holds. Run with `make board-parity BOARDS_DIR=<folder of *.dc.html>`. Writes .artifacts/board-parity/ (index.html,
// inventory.json and the PNG slices). Exits 1 when a built page has fewer illustrations or images, or fewer headings, than its board,
// when a board file is missing or does not render, or when a crop target is missing on the built page.
// Nothing leaves the machine: the browser resolves no host name except 127.0.0.1 (--host-resolver-rules), a board context aborts
// every request that is not file:// and closes every WebSocket, and the built pages are served from 127.0.0.1 only.
import { spawn, spawnSync } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import {
    BOARDS,
    BUILT_ROUTES,
    BUILT_WIDTHS,
    DISPLAY_BUTTON,
    SLICE_HEIGHT,
    THEMES,
} from "./board-parity.config.mjs";

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(FRONTEND, "..", ".artifacts", "board-parity");
const FONTS = path.join(FRONTEND, "src", "fonts");

const args = process.argv.slice(2);
const boardsDir = path.resolve(
    args.find((a) => !a.startsWith("--")) ?? process.env.BOARDS_DIR ?? "",
);
const skipBuild = args.includes("--skip-build");
if (!process.env.BOARDS_DIR && !args.find((a) => !a.startsWith("--"))) {
    console.error("Give the folder of *.dc.html boards: make board-parity BOARDS_DIR=<folder>");
    process.exit(2);
}

const slug = (s) => s.replace(/^\//, "").replace(/\//g, "-") || "home";

function freePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.once("error", reject);
        srv.listen(0, "127.0.0.1", () => {
            const { port } = srv.address();
            srv.close(() => resolve(port));
        });
    });
}

function build() {
    if (skipBuild && existsSync(path.join(FRONTEND, ".next/standalone/server.js"))) return;
    // A stale Turbopack cache can build old CSS, so start from none.
    rmSync(path.join(FRONTEND, ".next/cache/turbopack"), { recursive: true, force: true });
    const r = spawnSync("pnpm", ["exec", "next", "build"], {
        cwd: FRONTEND,
        stdio: "inherit",
        env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    });
    if (r.status !== 0) throw new Error("next build failed");
    // Guard against a build whose CSS lost the components' styles: a known component class must be in a CSS chunk.
    const cssDir = path.join(FRONTEND, ".next/static");
    const cssFiles = [];
    const walk = (dir) => {
        for (const e of readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, e.name);
            if (e.isDirectory()) walk(full);
            else if (e.name.endsWith(".css")) cssFiles.push(full);
        }
    };
    walk(cssDir);
    if (!cssFiles.some((f) => readFileSync(f, "utf8").includes(".shell-bar")))
        throw new Error(
            "the built CSS has no .shell-bar rule: the build is stale or broken. Delete frontend/.next and run again.",
        );
    // The standalone server serves static files and public/ only once they are copied in (as the container does).
    cpSync(
        path.join(FRONTEND, ".next/static"),
        path.join(FRONTEND, ".next/standalone/.next/static"),
        { recursive: true },
    );
    cpSync(path.join(FRONTEND, "public"), path.join(FRONTEND, ".next/standalone/public"), {
        recursive: true,
    });
}

async function startServer(port) {
    const child = spawn("node", [".next/standalone/server.js"], {
        cwd: FRONTEND,
        stdio: "ignore",
        env: {
            ...process.env,
            PORT: String(port),
            HOSTNAME: "127.0.0.1",
            NEXT_TELEMETRY_DISABLED: "1",
        },
    });
    for (let i = 0; i < 100; i++) {
        try {
            const res = await fetch(`http://127.0.0.1:${port}/`);
            if (res.ok) return child;
        } catch {
            /* not up yet */
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    child.kill();
    throw new Error("the standalone server did not start");
}

// The project fonts, from the files in src/fonts, so a board draws in the real faces with no outside request.
function fontCss() {
    const face = (family, file, weight) =>
        `@font-face{font-family:'${family}';src:url('${pathToFileURL(path.join(FONTS, file))}') format('woff2');font-weight:${weight};font-display:block}`;
    return [
        face("Bricolage Grotesque", "BricolageGrotesque-latin-opsz.woff2", "200 800"),
        face("Geist", "Geist-Variable.woff2", "100 900"),
        face("Geist Mono", "GeistMono-Variable.woff2", "100 900"),
    ].join("\n");
}

// What a page holds. `root` limits the count to one element (a cropped section) when given.
async function inventory(page, selector) {
    return page.evaluate((sel) => {
        const root = sel ? document.querySelector(sel) : document.body;
        if (!root) return null;
        const n = (q) => root.querySelectorAll(q).length;
        return {
            illustrations: n('svg[role="img"]') + n("img"),
            headings: n("h1, h2, h3"),
            links: n("a"),
            buttons: n("button"),
            inputs: n("input, textarea, select"),
        };
    }, selector ?? null);
}

// Takes SLICE_HEIGHT slices of the page, or of the clip box. Returns the written file names.
async function shoot(page, base, { selector, viewportOnly } = {}) {
    if (!viewportOnly) await loadLazyImages(page);
    let box;
    if (selector) {
        box = await page.locator(selector).first().boundingBox();
        if (!box) throw new Error(`no element for ${selector}`);
    } else {
        const height = viewportOnly
            ? page.viewportSize().height
            : await page.evaluate(() =>
                  Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
              );
        box = { x: 0, y: 0, width: page.viewportSize().width, height };
    }
    const files = [];
    for (let i = 0, y = 0; y < box.height; i++, y += SLICE_HEIGHT) {
        const file = `${base}-${String(i + 1).padStart(2, "0")}.png`;
        await page.screenshot({
            path: path.join(OUT, file),
            fullPage: !viewportOnly,
            clip: {
                x: box.x,
                y: box.y + y,
                width: box.width,
                height: Math.min(SLICE_HEIGHT, box.height - y),
            },
        });
        files.push(file);
    }
    return files;
}

// Scrolls to the bottom and back so lazy images load before a full-page shot.
async function loadLazyImages(page) {
    await page.evaluate(async () => {
        const step = Math.max(200, window.innerHeight / 2);
        const bottom = () =>
            Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
        for (let y = 0; y < bottom(); y += step) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, bottom());
        await new Promise((r) => setTimeout(r, 100));
        window.scrollTo(0, 0);
        await Promise.all(
            [...document.images].map((img) =>
                img.complete
                    ? null
                    : new Promise((r) => {
                          img.addEventListener("load", r, { once: true });
                          img.addEventListener("error", r, { once: true });
                          setTimeout(r, 3000);
                      }),
            ),
        );
    });
}

async function settle(page) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
}

async function shootBoard(browser, entry) {
    const url = pathToFileURL(path.join(boardsDir, `${entry.file}.dc.html`)).href;
    const css = fontCss();
    for (const js of [false, true]) {
        const context = await browser.newContext({
            viewport: { width: entry.width, height: 900 },
            colorScheme: entry.theme,
            reducedMotion: "reduce",
        });
        // "JavaScript off" means the board's own scripts never load (page.evaluate needs JavaScript enabled in the page).
        // A board is static markup; its only script is support.js, and its inline script is of type text/x-dc, which is inert.
        await context.routeWebSocket(/.*/, (ws) => ws.close());
        await context.route("**/*", (route) => {
            const req = route.request();
            const blocked =
                !req.url().startsWith("file:") || (!js && req.resourceType() === "script");
            return blocked ? route.abort() : route.continue();
        });
        const page = await context.newPage();
        try {
            await page.goto(url, { waitUntil: "load" });
            await page.addStyleTag({ content: css });
            await settle(page);
            // A board that did not draw with JavaScript off has no headings: try again with it on.
            let selector = null;
            if (entry.crop) {
                for (const s of entry.crop.board) if (await page.locator(s).count()) selector = s;
            }
            const inv = await inventory(page, selector);
            if (!inv || (inv.headings === 0 && !js)) continue;
            const base = `${entry.file}-${entry.theme}-${entry.width}`;
            const files = await shoot(page, base, { selector });
            return { inv, files, javaScript: js };
        } finally {
            await context.close();
        }
    }
    return { inv: null, files: [], javaScript: true };
}

async function shootBuilt(browser, port, spec, base) {
    const context = await browser.newContext({
        viewport: { width: spec.width, height: 900 },
        colorScheme: spec.theme,
        reducedMotion: "reduce",
    });
    const page = await context.newPage();
    try {
        await page.goto(`http://127.0.0.1:${port}${spec.route}`, { waitUntil: "networkidle" });
        if (spec.display) {
            await page.getByRole("button", { name: DISPLAY_BUTTON }).click();
            await page.getByRole("dialog", { name: "Display" }).waitFor();
        }
        await settle(page);
        let selector = null;
        if (spec.crop) {
            for (const s of spec.crop.build)
                if (!selector && (await page.locator(s).count())) selector = s;
            if (!selector)
                return {
                    inv: null,
                    files: [],
                    note: `no element for ${spec.crop.build.join(" or ")}`,
                };
        }
        const inv = await inventory(page, selector);
        const files = await shoot(page, base, { selector, viewportOnly: spec.display });
        return { inv, files };
    } finally {
        await context.close();
    }
}

function shortfalls(board, built, informational) {
    if (!board || !built) return [];
    const out = [];
    for (const k of ["illustrations", "headings"]) {
        if (built[k] < board[k]) out.push(`${k}: built ${built[k]} < board ${board[k]}`);
    }
    return informational ? [] : out;
}

function indexHtml(rows, extras) {
    const imgs = (files) => files.map((f) => `<img src="${f}" alt="">`).join("");
    const fmt = (i) =>
        i
            ? Object.entries(i)
                  .map(([k, v]) => `${k} ${v}`)
                  .join(", ")
            : "not found";
    const body = rows
        .map(
            (r) => `<section><h2>${r.name}${r.informational ? " (informational)" : ""}</h2>
<p>Board: ${fmt(r.board)}<br>Built: ${fmt(r.built)}${r.note ? `<br><strong>${r.note}</strong>` : ""}${r.shortfalls.length ? `<br><strong>Shortfall: ${r.shortfalls.join("; ")}</strong>` : ""}</p>
<div class="pair"><div><h3>Board${r.javaScript ? " (scripts allowed)" : ""}</h3>${imgs(r.boardFiles)}</div><div><h3>Built</h3>${imgs(r.builtFiles)}</div></div></section>`,
        )
        .join("\n");
    const extra = extras
        .map(
            (e) =>
                `<section><h2>${e.name}</h2><div class="pair"><div>${imgs(e.files)}</div></div></section>`,
        )
        .join("\n");
    return `<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Board parity</title>
<style>body{font:14px system-ui;margin:16px;background:#eee}.pair{display:flex;gap:16px;align-items:flex-start}.pair>div{flex:1;min-width:0}img{display:block;max-width:100%;margin-bottom:8px;border:1px solid #999}section{margin-bottom:48px}</style>
<h1>Board parity</h1>${body}<h1>Built pages alone</h1>${extra}</html>`;
}

async function main() {
    if (!existsSync(boardsDir)) throw new Error(`BOARDS_DIR not found: ${boardsDir}`);
    rmSync(OUT, { recursive: true, force: true });
    mkdirSync(OUT, { recursive: true });
    build();
    const port = await freePort();
    const server = await startServer(port);
    let failed = false;
    try {
        const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
        const browser = await chromium.launch({
            executablePath,
            args: [
                // Resolve no host name except 127.0.0.1, so nothing can reach the network.
                "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
                // A proxy given as an IP address would skip the rule above, so the browser uses no proxy at all.
                "--no-proxy-server",
                ...(executablePath ? ["--no-sandbox"] : []),
            ],
        });
        const rows = [];
        try {
            for (const entry of BOARDS) {
                if (!existsSync(path.join(boardsDir, `${entry.file}.dc.html`))) {
                    rows.push({
                        name: entry.file,
                        board: null,
                        built: null,
                        boardFiles: [],
                        builtFiles: [],
                        shortfalls: ["board file missing"],
                        note: "board file missing",
                    });
                    failed = true;
                    continue;
                }
                const b = await shootBoard(browser, entry);
                const base = `built-${entry.file}-${entry.theme}-${entry.width}`;
                const built = await shootBuilt(browser, port, entry, base);
                const short = shortfalls(b.inv, built.inv, entry.informational);
                if (!b.inv) short.push("board did not render");
                if (!built.inv) short.push(built.note ?? "built page missing");
                if (short.length) failed = true;
                rows.push({
                    name: entry.file,
                    informational: entry.informational,
                    javaScript: b.javaScript,
                    board: b.inv,
                    built: built.inv,
                    boardFiles: b.files,
                    builtFiles: built.files,
                    shortfalls: short,
                    note: built.note,
                });
                console.log(
                    `${entry.file}: board ${JSON.stringify(b.inv)} built ${JSON.stringify(built.inv)}${short.length ? ` SHORTFALL ${short.join("; ")}` : ""}`,
                );
            }
            const extras = [];
            for (const route of BUILT_ROUTES)
                for (const width of BUILT_WIDTHS)
                    for (const theme of THEMES) {
                        const base = `built-${slug(route)}-${theme}-${width}`;
                        const r = await shootBuilt(browser, port, { route, width, theme }, base);
                        extras.push({ name: base, files: r.files });
                    }
            writeFileSync(path.join(OUT, "index.html"), indexHtml(rows, extras));
            writeFileSync(
                path.join(OUT, "inventory.json"),
                JSON.stringify(
                    rows.map(
                        ({ name, informational, javaScript, board, built, shortfalls: s }) => ({
                            name,
                            informational: Boolean(informational),
                            boardJavaScript: javaScript,
                            board,
                            built,
                            shortfalls: s,
                        }),
                    ),
                    null,
                    2,
                ),
            );
        } finally {
            await browser.close();
        }
    } finally {
        server.kill();
    }
    console.log(`Wrote ${path.join(OUT, "index.html")}`);
    if (failed) {
        console.error("Board parity: inventory shortfall (see inventory.json).");
        process.exit(1);
    }
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
