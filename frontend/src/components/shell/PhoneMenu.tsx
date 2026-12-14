"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button, Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from "react-aria-components";
import { DisplayControls } from "./DisplayChoices";
import { MainNavLinks } from "./MainNav";

/**
 * The round "Menu" button on phones (board H-4). Since FE-123 (founder, 14 Dec 2026: "Yes, on every page") it shows on every
 * page below `md`, beside the Display button (FE-104); until then only the landing had it, in place of Display. It opens one
 * bottom sheet that holds the Main nav's links (the same list as the header's nav, with the current page bold and marked
 * `aria-current="page"`) and the Display choices (kept in the sheet, as on main, when Display moved beside it). The sheet is a
 * React Aria modal: focus stays inside, Escape or a tap outside closes it and focus returns to the Menu button. A link closes
 * it, because the header stays on screen when the page changes.
 */
export function PhoneMenu() {
    // After a link in the sheet changes the page, focus moves to the main landmark (the same place the skip link goes), so a
    // keyboard or screen reader user starts on the new page's content rather than back on the Menu button.
    const pathname = usePathname();
    const focusMainAfterNavigation = useRef(false);
    useEffect(() => {
        if (focusMainAfterNavigation.current) {
            focusMainAfterNavigation.current = false;
            document.getElementById("main")?.focus({ preventScroll: true });
        }
    }, [pathname]);
    return (
        <DialogTrigger>
            <Button
                aria-label="Menu"
                className="phone-menu-button inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-(--color-border-control) bg-(--color-bg-secondary) text-(--color-text-primary) data-[hovered]:bg-(--color-bg-tertiary)"
            >
                <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                >
                    <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
            </Button>
            <ModalOverlay
                isDismissable
                className="fixed inset-0 z-50 flex items-end justify-center bg-(--color-surface-overlay)"
            >
                <Modal className="surface-card max-h-[85dvh] w-full max-w-full overflow-y-auto rounded-t-(--border-radius-xl) rounded-b-none shadow-(--sheet-shadow)">
                    <Dialog aria-label="Menu" className="flex flex-col gap-4 p-4 pb-6 outline-none">
                        {({ close }) => (
                            <>
                                <Heading slot="title" className="sr-only">
                                    Menu
                                </Heading>
                                <nav aria-label="Main" className="flex flex-col">
                                    <MainNavLinks
                                        onLinkClick={(event, current) => {
                                            // Only a plain click on another page's link changes the page here; a modifier click
                                            // opens a new tab or window, and the current page's link leaves the path as it is
                                            // (focus returns to the Menu button), or, from a fragment, loads the page afresh
                                            // (MainNavLinks).
                                            const changesPage =
                                                !current &&
                                                event.button === 0 &&
                                                !(
                                                    event.metaKey ||
                                                    event.ctrlKey ||
                                                    event.shiftKey ||
                                                    event.altKey
                                                );
                                            focusMainAfterNavigation.current = changesPage;
                                            close();
                                        }}
                                        className="text-ink inline-flex min-h-11 items-center text-base font-medium"
                                    />
                                </nav>
                                <DisplayControls />
                                <Button
                                    onPress={close}
                                    className="btn-quiet min-h-11 self-stretch text-center"
                                >
                                    Close
                                </Button>
                            </>
                        )}
                    </Dialog>
                </Modal>
            </ModalOverlay>
        </DialogTrigger>
    );
}
