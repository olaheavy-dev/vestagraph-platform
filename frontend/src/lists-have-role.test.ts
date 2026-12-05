import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// vestagraph-platform#453: Safari with VoiceOver stops announcing a list when `list-style: none`
// (Tailwind's `list-none`) removes its bullets, so every such `ul` or `ol` says `role="list"`.
// WebKit bug 170179 and https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
    });
}

describe("lists with no bullets", () => {
    it('every ul or ol with list-none has role="list"', () => {
        const offenders: string[] = [];
        for (const file of sourceFiles(join(__dirname))) {
            const source = readFileSync(file, "utf8");
            for (const tag of source.matchAll(/<(?:ul|ol)\b[^>]*>/g)) {
                if (/\blist-none\b/.test(tag[0]) && !/\brole="list"/.test(tag[0])) {
                    offenders.push(`${file}: ${tag[0].slice(0, 60)}`);
                }
            }
        }
        expect(offenders).toEqual([]);
    });
});
