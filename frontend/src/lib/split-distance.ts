// No data imports here: the hero card runs in the browser and must not pull the generated data files into its bundle.

/** A generated distance such as "1,300 m" split into its number and unit, so the card can set the unit smaller; undefined if it has another shape. */
export function splitDistance(display: string): { value: string; unit: string } | undefined {
    const match = /^([\d,.]+)\s?(km|m)$/.exec(display);
    return match === null ? undefined : { value: match[1]!, unit: match[2]! };
}
