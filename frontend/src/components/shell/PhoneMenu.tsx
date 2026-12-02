"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button, Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from "react-aria-components";
import { DisplayControls } from "./DisplayChoices";
import { MAIN_LINKS } from "./nav-links";

/**
 * The landing's round "Menu" button on phones (board H-4; founder, 30 Nov 2026, "Nav links + Display (Recommended)"). It opens
 * one bottom sheet that holds How it works, About the data and the Display choices, so a phone header has one button, not
 * two (two would risk the 320 px Larger-text overflow that R12 fixed). The sheet is a React Aria modal: focus stays inside,
 * Escape or a tap outside closes it and focus returns to the Menu button. A link closes it, because the header stays on screen
 * when the page changes.
 */
export function PhoneMenu() {
    // The Menu button is hidden once the page is an inner one, so focus would be lost with the closed sheet. After a link in
    // the sheet changes the page, focus moves to the main landmark (the same place the skip link goes).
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
                                    {MAIN_LINKS.map(({ href, label }) => (
                                        <Link
                                            key={href}
                                            href={href}
                                            onClick={(event) => {
                                                // Only a plain click changes this page; a modifier click opens a new tab or window.
                                                const plain =
                                                    event.button === 0 &&
                                                    !(
                                                        event.metaKey ||
                                                        event.ctrlKey ||
                                                        event.shiftKey ||
                                                        event.altKey
                                                    );
                                                focusMainAfterNavigation.current = plain;
                                                close();
                                            }}
                                            className="text-ink inline-flex min-h-11 items-center text-base font-medium"
                                        >
                                            {label}
                                        </Link>
                                    ))}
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
