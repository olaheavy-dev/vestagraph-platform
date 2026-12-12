"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type ReportedFacts = { has: (key: string) => boolean; add: (key: string) => void };

const NONE: ReportedFacts = { has: () => false, add: () => {} };
const Context = createContext<ReportedFacts>(NONE);

/**
 * Which facts this page has reported (REPORT-16). React state only: nothing is written to a cookie, storage or cache, because a
 * remembered "already reported" on the device would need consent (PECR). Closing the page forgets it. The key is `${topicKey}|${recordId}`.
 */
export function ReportedFactsProvider({ children }: { children: ReactNode }) {
    const [keys, setKeys] = useState<ReadonlySet<string>>(() => new Set());
    const add = useCallback((key: string) => setKeys((current) => new Set(current).add(key)), []);
    const value = useMemo(() => ({ has: (key: string) => keys.has(key), add }), [keys, add]);
    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useReportedFacts(): ReportedFacts {
    return useContext(Context);
}
