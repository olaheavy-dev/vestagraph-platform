import { api } from "@/lib/api/browser";
import type { FactContext } from "@/lib/area/topic-detail";

import { solveBotCheck } from "./bot-check";
import { reportBody, type Reason } from "./report-body";

export type SendResult = "sent" | "failed" | "offline";

type Client = Pick<typeof api, "POST">;

/**
 * Sends one report (REPORT-13). Offline (before the send, or when it throws) sends nothing and queues nothing (REPORT-18). Every other outcome that is not a 204,
 * including a thrown error and Cloudflare's HTML 429 page, is "failed", so the page says one thing and reveals nothing (REPORT-17,
 * REPORT-19). Nothing is logged or kept.
 */
export async function sendReport(
    fact: FactContext,
    reason: Reason,
    options: {
        signal: AbortSignal;
        online: () => boolean;
        client?: Client;
        solve?: (signal: AbortSignal) => Promise<string>;
    },
): Promise<SendResult> {
    if (!options.online()) return "offline";
    const client = options.client ?? api;
    const solve = options.solve ?? ((signal: AbortSignal) => solveBotCheck(signal));
    try {
        const proof = await solve(options.signal);
        const { response } = await client.POST("/api/report-problem", {
            body: reportBody(fact, reason, proof),
            signal: options.signal,
        });
        return response.status === 204 ? "sent" : "failed";
    } catch {
        // Offline during the send reads as offline too (design: "Offline before or during the send").
        return options.online() ? "failed" : "offline";
    }
}
