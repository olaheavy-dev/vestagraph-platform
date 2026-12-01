/** The first focusable element on every page: jumps over the header to the page's main content. */
export function SkipLink() {
    return (
        <a
            href="#main"
            className="focus:bg-action focus:text-on-action sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:px-4"
        >
            Skip to main content
        </a>
    );
}
