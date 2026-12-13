// Writes the web-sized copies of the atmosphere photos into frontend/public/images/.
// Run it by hand with `make resize-images` when a source photo or a size changes, then commit the output
// (the committed files are the source of truth; CI does not run this). sharp is a build-only dev tool
// (register line BE-48): nothing under src/ imports it, so it never reaches the app bundle.
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const sourceDir = join(here, "..", "..", "docs", "assets", "imagery");
const outDir = join(here, "..", "public", "images");

// Widths are the design board's display sizes, 1x and 2x: the street band is up to 1312 px wide
// (358 px on a phone), the kitchen photo 360 px wide (full width on a phone, 358 px), the park bench 470 px wide on desktop.
const photos = [
    { name: "01-terraced-street", widths: [800, 1600] },
    { name: "02-kitchen-table", widths: [400, 800] },
    // How it works hero (#593): 430 px wide on desktop, full width (350 px) on a phone.
    { name: "06-home-viewing", widths: [480, 960] },
    // The park bench in How it works: 470 px wide beside the steps on desktop, full width inside step 2 below that (up to 600 px).
    { name: "08-park-bench", widths: [600, 1200] },
    // The About the data banner (2800 x 1200), framed beside the headline: about 520 px wide on desktop, full width below that (up to 720 px).
    { name: "07-about-the-data-banner", widths: [720, 1440] },
];

await mkdir(outDir, { recursive: true });
for (const { name, widths } of photos) {
    for (const width of widths) {
        const base = sharp(join(sourceDir, `${name}.jpg`)).resize({
            width,
            withoutEnlargement: true,
        });
        // sharp drops EXIF and other metadata by default; the sources carry none anyway.
        await base
            .clone()
            .webp({ quality: 78 })
            .toFile(join(outDir, `${name}-${width}.webp`));
        await base
            .clone()
            .jpeg({ quality: 78, mozjpeg: true })
            .toFile(join(outDir, `${name}-${width}.jpg`));
    }
}
console.log(`Wrote ${photos.length * 4} files to ${outDir}`);
