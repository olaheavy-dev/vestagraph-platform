import { Icon, type IconName } from "@/components/art/Icon";

/** The map's place categories (tokens.css, FE-08): one muted colour each, always with its icon and a name in words. */
export type PinCategory =
    "transport" | "shops" | "health" | "schools" | "parks" | "police" | "worship";

const COLOURS: { [category in PinCategory]: string } = {
    transport: "text-(--color-map-marker-transport) border-(--color-map-marker-transport)",
    shops: "text-(--color-map-marker-shops) border-(--color-map-marker-shops)",
    health: "text-(--color-map-marker-health) border-(--color-map-marker-health)",
    schools: "text-(--color-map-marker-schools) border-(--color-map-marker-schools)",
    parks: "text-(--color-map-marker-parks) border-(--color-map-marker-parks)",
    police: "text-(--color-map-marker-police) border-(--color-map-marker-police)",
    worship: "text-(--color-map-marker-worship) border-(--color-map-marker-worship)",
};

const BY_ICON: Partial<{ [icon in IconName]: PinCategory }> = {
    bus: "transport",
    rail: "transport",
    shop: "shops",
    pharmacy: "health",
    health: "health",
    school: "schools",
    park: "parks",
    police: "police",
    worship: "worship",
};

/** The category of a place's icon (the places list's own icon); a place with no category is drawn as shops, as its icon is. */
export function categoryOf(icon: IconName): PinCategory {
    return BY_ICON[icon] ?? "shops";
}

/**
 * The colour-coded category pin (v3 review, "Category-pinned At a glance"): a ring and an icon in the category's map colour. It is
 * decoration: the label beside it always names the place in words, so it is hidden from screen readers and colour is never the only cue.
 */
export function PinBadge({ icon, category }: { icon: IconName; category?: PinCategory }) {
    return (
        <span
            aria-hidden="true"
            data-pin={category ?? categoryOf(icon)}
            className={`inline-flex size-7 flex-none items-center justify-center rounded-full border-[1.5px] ${COLOURS[category ?? categoryOf(icon)]}`}
        >
            <Icon name={icon} size={16} />
        </span>
    );
}
