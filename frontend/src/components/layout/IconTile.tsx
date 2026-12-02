import { Icon, type IconName } from "@/components/art/Icon";

/**
 * The 40 px rounded tile that holds a line icon (board L-8): radius 10, the sage tint, a lit top edge and a faint ring.
 * The school row of the "How to read a result" card draws it with radius 12 and a 22 px icon (board L-16).
 */
export function IconTile({
    icon,
    radius = 10,
    iconSize = 18,
}: {
    icon: IconName;
    radius?: 10 | 12;
    iconSize?: 18 | 22;
}) {
    return (
        <span
            aria-hidden="true"
            className={`inline-flex size-10 flex-none items-center justify-center ${radius === 12 ? "rounded-[12px]" : "rounded-[10px]"} bg-(--color-bg-tint-sage) text-(--color-accent-primary) shadow-[inset_0_1px_0_var(--color-bg-secondary),inset_0_0_0_1px_var(--color-border-primary)]`}
        >
            <Icon name={icon} size={iconSize} />
        </span>
    );
}
