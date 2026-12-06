import { keepFragmentWhileHydrating } from "@/lib/keep-fragment";

// Runs before the app hydrates (https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation-client). Check an area keeps
// the visitor's address fragment, which Next's router would otherwise write over while it hydrates.
keepFragmentWhileHydrating(window, 5000);
