import type { Metadata } from "next";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { sampleSchool } from "@/lib/sample-school";

export const metadata: Metadata = { title: "Ask about an area in the chat" };

// The chat page (#600): its own workspace topbar in place of the site header (WCHAT-01, WCHAT-03: no sidebar and no menu drawer), so
// it sits outside the (site) route group; the site footer is kept under the workspace. The Display panel's preview distance is read
// here, on the server, as the site header does, so the browser never imports the generated data.
export default function Chat() {
    return <ChatWorkspace displayPreview={sampleSchool().distance} />;
}
