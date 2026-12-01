/**
 * PLACEHOLDER for the brand mark (the "Lit doorway", compact form), which Task 2 builds as
 * `frontend/src/components/art/BrandMark.tsx`. Task 3 must not import from `art/` (Task 2 owns it and has not merged), so this
 * draws a plain block and a dot in the same two token colours. It fills the `.brand-mark` box that the header sizes (34, 30
 * or 26 px). MERGE STEP: in SiteHeader.tsx replace `<BrandMarkSlot />` with `<BrandMark />` from
 * "@/components/art/BrandMark" (give it `className="size-full"` or `width="100%" height="100%"` so the box sets the size), then
 * delete this file and its mention in the SiteHeader test.
 */
export function BrandMarkSlot() {
    return (
        <svg viewBox="0 0 64 64" className="block size-full" data-brand-mark-slot>
            <rect x="6" y="6" width="52" height="52" rx="4" fill="var(--color-accent-primary)" />
            <circle cx="22" cy="21" r="5" fill="var(--color-hearth)" />
        </svg>
    );
}
