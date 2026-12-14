"use client";

import { useState } from "react";
import {
    Button,
    Dialog,
    DialogTrigger,
    Heading,
    Modal,
    ModalOverlay,
    Popover,
} from "react-aria-components";
import { Icon } from "@/components/art/Icon";
import {
    DisplayChoicesProvider,
    DisplayControls,
    useOptionalDisplayChoices,
} from "./DisplayChoices";
import { useIsPhone } from "./useIsPhone";

/**
 * The "Display" button and its panel (DISP-01), built with React Aria's `DialogTrigger`, `Popover` and `Dialog`: the button
 * opens a small panel with the Theme and Text size groups (a popover from `md` up; below it, the board's bottom sheet with a
 * grab handle, a visible title and a Close button, D-1). Escape, Close or a click outside closes it and focus returns to the
 * button (DISP-06). Nothing is stored (DISP-05). The button reads "Display" and is named "Display: theme and text size"
 * (founder, 30 Nov 2026). Inside the header, the choices come from the shared provider; on its own the panel makes one.
 */
export function DisplayPanel({ preview }: { preview?: string | undefined }) {
    return useOptionalDisplayChoices() === null ? (
        <DisplayChoicesProvider preview={preview}>
            <Panel />
        </DisplayChoicesProvider>
    ) : (
        <Panel />
    );
}

function Panel() {
    const livePhone = useIsPhone();
    // The layout is fixed when the panel opens: if the window crosses `md` while it is open, the panel keeps its layout, so
    // Escape or Close still closes it and focus still returns to the button.
    const [open, setOpen] = useState(false);
    const [openAsPhone, setOpenAsPhone] = useState(false);
    const phone = open ? openAsPhone : livePhone;
    return (
        <DialogTrigger
            isOpen={open}
            onOpenChange={(next) => {
                if (next) setOpenAsPhone(livePhone);
                setOpen(next);
            }}
        >
            <Button
                aria-label="Display: theme and text size"
                className="btn-quiet min-h-11 min-w-11 data-[pressed]:bg-(--color-bg-tertiary)"
            >
                <Icon name="display" />
                <span className="display-label">Display</span>
            </Button>
            {phone ? (
                <ModalOverlay
                    isDismissable
                    className="fixed inset-0 z-50 flex items-end justify-center bg-(--color-surface-overlay)"
                >
                    <Modal className="surface-card max-h-[85dvh] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-[1.25rem] rounded-b-none shadow-(--sheet-shadow)">
                        <Dialog className="flex flex-col outline-none">
                            {({ close }) => (
                                <>
                                    <span
                                        aria-hidden="true"
                                        className="mx-auto mt-2 h-1 w-10 rounded-full bg-(--color-border-strong)"
                                    />
                                    <div className="flex items-center justify-between gap-2 border-b border-(--color-border-primary) px-4 pt-2 pb-2.5">
                                        <Heading slot="title" className="text-lg font-semibold">
                                            Display
                                        </Heading>
                                        <Button
                                            aria-label="Close"
                                            onPress={close}
                                            className="inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-(--color-bg-tertiary) text-(--color-text-primary)"
                                        >
                                            <Icon name="close" size={16} />
                                        </Button>
                                    </div>
                                    <div className="flex flex-col gap-3 px-4 pt-1 pb-6">
                                        <DisplayControls />
                                    </div>
                                </>
                            )}
                        </Dialog>
                    </Modal>
                </ModalOverlay>
            ) : (
                <Popover
                    placement="bottom end"
                    className="text-ink w-[min(22rem,calc(100vw-1.5rem))] rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary) p-4 shadow-(--shadow-md)"
                >
                    <Dialog aria-label="Display" className="flex flex-col gap-3 outline-none">
                        <Heading slot="title" className="sr-only">
                            Display
                        </Heading>
                        <DisplayControls />
                    </Dialog>
                </Popover>
            )}
        </DialogTrigger>
    );
}
