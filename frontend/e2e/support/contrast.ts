// WCAG 2.x contrast helpers for the parity specs. A colour comes from getComputedStyle as "rgb(r, g, b)" or "rgba(r, g, b, a)".

export type Rgb = [number, number, number];

export function rgb(colour: string): Rgb {
    const m = /rgba?\(([^)]+)\)/.exec(colour);
    if (m === null) throw new Error(`not a colour: ${colour}`);
    const [r, g, b] = m[1]!.split(/[ ,/]+/).map(Number);
    return [r!, g!, b!];
}

/** The WCAG contrast ratio between two opaque colours (1 to 21). */
export function ratio(a: Rgb, b: Rgb): number {
    const lum = ([r, g, b]: Rgb) => {
        const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
}

/** A colour with some opacity laid over an opaque base. */
export function over(top: Rgb, alpha: number, base: Rgb): Rgb {
    return top.map((c, i) => c * alpha + base[i]! * (1 - alpha)) as Rgb;
}
