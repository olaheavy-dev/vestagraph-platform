// The words and links of "Use in ChatGPT or Claude" (docs/specs/pilot/use-in-chatgpt-or-claude.feature, HOWTO-03 to HOWTO-28).
// Every step and statement comes from the specification, which follows the research of 15 Nov 2026
// (docs/reviews/2026-11-15-use-in-assistant-research.md); nothing here is taken from memory of either app (rule 1). The step sentences
// are the scenarios' wording; where a scenario lists a step's parts rather than quoting it (HOWTO-21, steps 2 and 3 of HOWTO-25), the
// sentence joins those parts and is proposed wording for the founder's copy review. The short titles and the monospace cues are the
// approved review's (#603), with the cues using only the button and field names the steps name.

/**
 * The server's one public HTTPS address (HOWTO-22). It stays null until the public MCP server is built, so the page shows no address
 * and no Copy button; set it then, in this one place, and both apps' steps use it.
 */
export const SERVER_ADDRESS: string | null = null;

export interface Step {
    title: string;
    /** A decorative cue in the app's own words; aria-hidden, because the sentence says the same. */
    cue: string;
    text: string;
}

export const CHATGPT_STEPS: readonly Step[] = [
    {
        title: "Open ChatGPT Plugins",
        cue: "chatgpt.com/plugins",
        text: "Go to ChatGPT Plugins (chatgpt.com/plugins).",
    },
    {
        title: "Add custom MCP server",
        cue: "+ Add custom MCP server",
        text: "Select the plus button, then “Add custom MCP server”.",
    },
    {
        title: "Name & server address",
        cue: "Name | Connection: server address",
        text: "Enter a name and, under Connection, the server address.",
    },
    {
        title: "Choose no authentication",
        cue: "Authentication → No authentication",
        text: "Under authentication, choose “No authentication”. OpenAI lists it with OAuth as an authentication option.",
    },
    {
        title: "Review & create",
        cue: "I understand and want to continue → Create as a plugin",
        text: "Review the risk warning and select “I understand and want to continue”, then “Create as a plugin”.",
    },
    {
        title: "Install & start chatting",
        cue: "Install → New conversation",
        text: "Install it, then start a new conversation with the plugin enabled.",
    },
];

export const CLAUDE_STEPS: readonly Step[] = [
    {
        title: "Open Connectors",
        cue: "Customize → Connectors → Add",
        text: "On Free, Pro, Max or Ultra: open Customize, then Connectors, then Add, then “Add custom connector”.",
    },
    {
        title: "Enter name & address",
        cue: "Name | server address → Continue",
        text: "Enter a name and the server address, then select Continue.",
    },
    {
        title: "Choose “No sign-in”",
        cue: "Authentication → No sign-in → Add",
        text: "Choose the authentication option “No sign-in”, then Add, then Connect if shown.",
    },
    {
        title: "Team & Enterprise",
        cue: "Organization settings → Connectors → Add → Custom → Web",
        text: "On Team and Enterprise, an Owner (on Enterprise, also a member with a custom role that can manage libraries) adds it in Organization settings, then Connectors, then Add, Custom, Web. Members then select Connect under Customize, then Connectors.",
    },
];

/** The app makers' own pages, read on 15 Nov 2026 (the research's facts table). The link names are the specification's. */
export const LINKS = {
    chatgptUi: {
        href: "https://developers.openai.com/apps-sdk/build/chatgpt-ui",
        label: "OpenAI: ChatGPT UI",
    },
    interactiveTools: {
        href: "https://claude.com/blog/interactive-tools-in-claude",
        label: "Anthropic: interactive tools in Claude",
    },
    fullerApps: {
        href: "https://claude.com/blog/interactive-connectors-full-tool",
        label: "Anthropic: fuller in-chat apps",
    },
    pluginsReference: {
        href: "https://developers.openai.com/plugins/reference",
        label: "OpenAI plugins reference",
    },
    claudeHelp: {
        href: "https://support.claude.com/en/articles/11175166",
        label: "Claude help: custom connectors",
    },
    claudeDocs: {
        href: "https://claude.com/docs/connectors/custom/remote-mcp",
        label: "Claude: custom connectors",
    },
    addCustomServer: {
        href: "https://developers.openai.com/api/docs/guides/custom-mcp-server",
        label: "OpenAI: Add custom MCP server",
    },
    developerMode: {
        href: "https://developers.openai.com/api/docs/guides/developer-mode",
        label: "OpenAI developer mode page",
    },
} as const;
