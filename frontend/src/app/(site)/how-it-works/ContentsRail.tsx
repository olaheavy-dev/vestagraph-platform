"use client";

import { useEffect, useState } from "react";

export type ContentsItem = { id: string; title: string };

/**
 * The "On this page" contents (How it works, Editorial Field Guide, review of 12 Dec 2026): numbered links to the sections, and
 * the link of the section being read is marked with `aria-current="location"` (an IntersectionObserver; without one the first link
 * stays marked). The label is a `<p>`, never a heading, so the page keeps one h1 and seven h2s (HOW-13). Smooth scrolling is CSS
 * (how-it-works.css), so it follows `prefers-reduced-motion`.
 */
export function ContentsRail({ items }: { items: readonly ContentsItem[] }) {
    const [current, setCurrent] = useState(items[0]?.id);

    useEffect(() => {
        if (typeof IntersectionObserver === "undefined") return;
        const targets = items
            .map((item) => document.getElementById(item.id))
            .filter((element): element is HTMLElement => element !== null);
        // The last section cannot reach the band when the page ends, so at the bottom of the page it is the one being read.
        const atBottom = () =>
            window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        // A section counts as being read while it crosses the band 20% to 35% down the window; the last one seen in that band wins.
        // The margins are in pixels worked out from the window's height: the specification resolves a percentage margin against the
        // root's width on every side, so percentages would leave no band on a wide, short window in a browser that follows it.
        let observer: IntersectionObserver | undefined;
        const observe = () => {
            observer?.disconnect();
            const height = window.innerHeight;
            const top = Math.round(height * 0.2);
            const bottom = Math.round(height * 0.65);
            observer = new IntersectionObserver(
                (entries) => {
                    const visible = entries.filter((entry) => entry.isIntersecting);
                    const last = visible[visible.length - 1];
                    if (atBottom()) setCurrent(items[items.length - 1]?.id);
                    else if (last) setCurrent((last.target as HTMLElement).id);
                },
                { rootMargin: `-${top}px 0px -${bottom}px 0px` },
            );
            for (const target of targets) observer.observe(target);
        };
        observe();
        // A new window height needs new margins; wait until the resizing stops.
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onResize = () => {
            clearTimeout(timer);
            timer = setTimeout(observe, 150);
        };
        window.addEventListener("resize", onResize);
        const onScroll = () => {
            if (atBottom()) setCurrent(items[items.length - 1]?.id);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            clearTimeout(timer);
            observer?.disconnect();
            window.removeEventListener("resize", onResize);
            window.removeEventListener("scroll", onScroll);
        };
    }, [items]);

    return (
        <nav aria-label="On this page" className="how-toc">
            <p className="how-toc-label">On this page</p>
            <ol role="list" className="how-toc-list">
                {items.map((item, index) => (
                    <li key={item.id}>
                        <a
                            href={`#${item.id}`}
                            className="how-toc-link"
                            aria-current={current === item.id ? "location" : undefined}
                            onClick={() => setCurrent(item.id)}
                        >
                            <span className="how-toc-num" aria-hidden="true">
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <span>{item.title}</span>
                        </a>
                    </li>
                ))}
            </ol>
        </nav>
    );
}
