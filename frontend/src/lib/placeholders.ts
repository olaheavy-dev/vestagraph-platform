import launchPlaceholders from "./generated/launch-placeholders.json";

// The draft strings the launch guard looks for (SE-07, OP-06). The text lives once, in tools/launch_placeholders.json,
// and reaches the web app through the generated copy in ./generated/. Pages import these constants and never retype the text.
function pick(start: string): string {
    const found = launchPlaceholders.find((entry) => entry.startsWith(start));
    if (found === undefined) throw new Error(`No launch placeholder starts with "${start}".`);
    return found;
}

export const PLACEHOLDERS = {
    legalToWrite: pick("To be written before launch"),
    contactToAdd: pick("Contact details to be added"),
    testingToComplete: pick("To be completed after testing"),
    draftWording: pick("Draft wording"),
    pageNotBuilt: pick("Page not built yet"),
    townSearchNotBuilt: pick("Searching by town or place"),
} as const;
