// Which board (a saved *.dc.html file) is compared with which built page (decision 0031, board-parity plan Task 9).
// `file` is the board's file name without ".dc.html". `route`, `width` and `theme` say how the built page is shot.
// `crop` lists selectors for one section: the first match is cropped, on the board and on the built page.
// `display` opens the Display control on the built page before the shot (a sheet at 390 px).
// `informational` reports the inventory but never fails the run (the Display board holds several frames side by side).

const ASSISTANT = {
    board: ['section[aria-label="Use Vestagraph in ChatGPT or Claude"]'],
    // The id named in the plan first; the section as it stands today second.
    build: ["#use-in-chatgpt-or-claude", 'section[aria-labelledby="in-assistant"]'],
};

export const BOARDS = [
    { file: "Landing", route: "/", width: 1280, theme: "light" },
    { file: "LandingDark", route: "/", width: 1280, theme: "dark" },
    { file: "LandingPhone", route: "/", width: 390, theme: "light" },
    { file: "LandingPhoneDark", route: "/", width: 390, theme: "dark" },
    { file: "LandingAssistantSection", route: "/", width: 1280, theme: "light", crop: ASSISTANT },
    {
        file: "LandingAssistantSectionDark",
        route: "/",
        width: 1280,
        theme: "dark",
        crop: ASSISTANT,
    },
    {
        file: "LandingAssistantSectionPhone",
        route: "/",
        width: 390,
        theme: "light",
        crop: ASSISTANT,
    },
    { file: "HowItWorks", route: "/how-it-works", width: 1440, theme: "light" },
    { file: "HowItWorksDark", route: "/how-it-works", width: 1440, theme: "dark" },
    { file: "HowItWorksPhone", route: "/how-it-works", width: 390, theme: "light" },
    { file: "Privacy", route: "/privacy", width: 1440, theme: "light" },
    { file: "PrivacyDark", route: "/privacy", width: 1440, theme: "dark" },
    { file: "PrivacyPhone", route: "/privacy", width: 390, theme: "light" },
    { file: "Accessibility", route: "/accessibility", width: 1440, theme: "light" },
    { file: "AccessibilityDark", route: "/accessibility", width: 1440, theme: "dark" },
    { file: "AccessibilityPhone", route: "/accessibility", width: 390, theme: "light" },
    {
        file: "DisplaySettings",
        route: "/how-it-works",
        width: 390,
        theme: "light",
        display: true,
        informational: true,
    },
    {
        file: "DisplaySettingsDark",
        route: "/how-it-works",
        width: 390,
        theme: "dark",
        display: true,
        informational: true,
    },
    // Check an area, B2 (#153): the result. The phone boards are compared as one page; the desktop boards draw a map this batch has no
    // counterpart for (FE-105), and AreaStatesPilot and ShareStates hold several frames side by side, so those three only report.
    { file: "AreaResult", route: "/area#sample", width: 390, theme: "light" },
    { file: "AreaResultDark", route: "/area#sample", width: 390, theme: "dark" },
    {
        file: "AreaResultDesktop",
        route: "/area#sample",
        width: 1440,
        theme: "light",
        informational: true,
    },
    {
        file: "AreaResultDesktopDark",
        route: "/area#sample",
        width: 1440,
        theme: "dark",
        informational: true,
    },
    {
        file: "AreaStatesPilot",
        route: "/area#postcode=NB7%201RR",
        width: 390,
        theme: "light",
        informational: true,
    },
    { file: "ShareStates", route: "/area#sample", width: 390, theme: "light", informational: true },
    // Check an area, B3 (#153): a topic's detail. TopicSheets holds four phone sheets side by side (Schools, Recorded crime, Deprivation,
    // Flood), so it only reports; TopicPanelFlood is the one desktop panel the built page has a counterpart for.
    {
        file: "TopicSheets",
        route: "/area#postcode=NB1%204XY&topic=schools",
        width: 390,
        theme: "light",
        informational: true,
    },
    {
        file: "TopicPanelFlood",
        route: "/area#postcode=NB1%204XY&topic=flood",
        width: 1440,
        theme: "light",
    },
];

// Built pages that are also shot alone, at a phone's and a desktop's width, in both themes.
export const BUILT_ROUTES = ["/", "/how-it-works", "/privacy", "/accessibility"];
export const BUILT_WIDTHS = [390, 1440];
export const THEMES = ["light", "dark"];

export const SLICE_HEIGHT = 1100;
export const DISPLAY_BUTTON = "Display: theme and text size";
