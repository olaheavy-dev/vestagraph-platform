import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

// vestagraph-platform#453: Safari with VoiceOver stops announcing a list when `list-style: none`
// removes its bullets. Tailwind's preflight does that to every list, so each `ul` or `ol` says
// `role="list"` unless it puts the bullets or numbers back (`list-disc`, `list-decimal`).
// WebKit bug 170179 and https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
    });
}

type Found = { where: string; ok: boolean };

/** Every `ul` and `ol` element in a source file, parsed as JSX (so `=>` or `>` inside a tag is fine). */
export function listTags(file: string, source: string): Found[] {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const found: Found[] = [];
    const visit = (node: ts.Node) => {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            const name = node.tagName.getText(tree);
            if (name === "ul" || name === "ol") {
                const attributes = node.attributes.properties;
                const text = node.attributes.getText(tree);
                const hasRole = attributes.some(
                    (a) =>
                        ts.isJsxAttribute(a) &&
                        a.name.getText(tree) === "role" &&
                        a.initializer !== undefined &&
                        ts.isStringLiteral(a.initializer) &&
                        a.initializer.text === "list",
                );
                const showsMarkers = /\blist-(?:disc|decimal)\b/.test(text);
                const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1;
                found.push({ where: `${file}:${line} <${name}>`, ok: hasRole || showsMarkers });
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(tree);
    return found;
}

describe("lists with no bullets", () => {
    it("finds a list tag that has => or > inside it", () => {
        const source = `export const A = () => <ul className="list-none" data-x={(a) => a > 1}><li /></ul>;`;
        expect(listTags("a.tsx", source)).toEqual([{ where: "a.tsx:1 <ul>", ok: false }]);
    });

    it("accepts role=list, list-disc and list-decimal, and flags a bare list", () => {
        const source = [
            `const A = () => <ol role="list" className="list-none" />;`,
            `const B = () => <ul className="list-disc pl-5" />;`,
            `const C = () => <ol className="list-decimal" />;`,
            `const D = () => <ul className="m-0" />;`,
        ].join("\n");
        expect(listTags("a.tsx", source).map((f) => f.ok)).toEqual([true, true, true, false]);
    });

    it('every ul or ol has role="list" unless it shows its own bullets or numbers', () => {
        const all = sourceFiles(__dirname).flatMap((file) =>
            listTags(file, readFileSync(file, "utf8")),
        );
        expect(all.length).toBeGreaterThan(0); // the scan really looked at something
        expect(all.filter((f) => !f.ok).map((f) => f.where)).toEqual([]);
    });
});
