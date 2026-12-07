"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import type { FactContext, TopicDetailView } from "@/lib/area/topic-detail";
import { TopicDetail } from "./TopicDetail";

/**
 * A topic's detail as a bottom sheet (TOPIC-02, TOPIC-15; TopicSheets board). It is a React Aria modal: focus stays inside while it is
 * open, Escape, a tap outside or Close closes it, and the page behind cannot be reached. The open topic lives in the address (see
 * `useOpenTopic`), so Back closes it too, and focus goes back to the row that opened it. The sheet is drawn only while a topic is open.
 */
export function TopicSheet({
    detail,
    onClose,
    renderFactAction,
}: {
    detail: TopicDetailView;
    onClose: () => void;
    renderFactAction?: (fact: FactContext) => ReactNode;
}) {
    // Focus starts on the title, as the panel's does; the dialog keeps its name.
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, [detail.key]);
    return (
        <ModalOverlay
            isOpen
            isDismissable
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-(--color-surface-overlay)"
        >
            <Modal className="surface-card flex max-h-[92dvh] w-full max-w-[40rem] flex-col overflow-hidden rounded-t-(--border-radius-xl) rounded-b-none shadow-(--sheet-shadow)">
                <Dialog
                    aria-label={detail.name}
                    className="flex min-h-0 flex-1 flex-col outline-none"
                >
                    <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-10 flex-none self-center rounded-full bg-(--color-border-strong)"
                    />
                    <TopicDetail
                        detail={detail}
                        onClose={onClose}
                        headingRef={heading}
                        {...(renderFactAction ? { renderFactAction } : {})}
                    />
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
}
