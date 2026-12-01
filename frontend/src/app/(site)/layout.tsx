import { SiteShell } from "@/components/shell/SiteShell";

// Every page of the site sits inside this route group, and so inside the shared shell.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return <SiteShell>{children}</SiteShell>;
}
