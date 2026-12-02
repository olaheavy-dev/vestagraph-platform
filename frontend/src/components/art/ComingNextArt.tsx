// Exported from the design canvas (project boards, version 1796076865-a869); see docs/assets/README.md, "Design canvas artwork".
// Text-free by rule (AGENTS.md rule 2): words come from the page and every figure from the generated files. Colours are
// the --art-* variables in src/styles/art-palette.css, one set for light and one for dark.

export const COMING_NEXT_LABEL =
    "A model street with one lit home, joined by a dotted path to a cost slip, two comparison cards and an open question";

/** The "Coming next" scene (440 by 260). */
export function ComingNextArt({ label = COMING_NEXT_LABEL }: { label?: string }) {
    return (
        <svg
            role="img"
            aria-label={label}
            viewBox="0 0 440 260"
            className="block h-auto w-full rounded-2xl"
        >
            <defs>
                <filter id="vga-cn-1" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="5.3" />
                </filter>
            </defs>
            <rect width="440" height="260" className="vga-f1" />
            <polygon
                points="209.5,43.8 395.1,151 230.5,246 44.9,138.8"
                className="vga-f69 vga-fo70"
            />
            <polygon
                points="151.7,77.2 337.3,184.3 321.6,193.4 136,86.3"
                className="vga-f71 vga-fo72"
            />
            <polygon
                points="213,58 267.3,89.3 230.5,110.5 176.2,79.2"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="255,82.2 218.2,103.5 218.2,69.1 255,47.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f81 vga-s76"
            />
            <polygon
                points="176.2,79.2 218.2,103.5 218.2,69.1 176.2,44.8"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f87 vga-s76"
            />
            <polygon
                points="213,23.6 255,47.9 218.2,69.1 176.2,44.8"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f88 vga-s76"
            />
            <polygon points="213,23.6 255,47.9 236.6,38.3 194.6,14" className="vga-f79" />
            <polygon
                points="255,47.9 218.2,69.1 236.6,38.3"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f81 vga-s76"
            />
            <polygon points="176.2,44.8 218.2,69.1 236.6,38.3 194.6,14" className="vga-f53" />
            <polygon points="192.2,88.4 202.3,94.2 202.3,75.3 192.2,69.5" className="vga-f83" />
            <polygon
                points="269,90.3 323.3,121.7 286.5,142.9 232.3,111.6"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon points="311,114.6 274.3,135.8 274.3,101.4 311,80.2" className="vga-f89" />
            <polygon points="232.3,111.6 274.3,135.8 274.3,101.4 232.3,77.2" className="vga-f90" />
            <polygon points="269,56 311,80.2 274.3,101.4 232.3,77.2" className="vga-f61" />
            <polygon points="269,56 311,80.2 292.7,70.6 250.6,46.3" className="vga-f79" />
            <polygon points="311,80.2 274.3,101.4 292.7,70.6" className="vga-f89" />
            <polygon points="232.3,77.2 274.3,101.4 292.7,70.6 250.6,46.3" className="vga-f53" />
            <polygon points="248.2,120.8 258.3,126.6 258.3,107.7 248.2,101.9" className="vga-f83" />
            <circle cx="292.7" cy="103.9" r="3.4" className="vga-f84" />
            <circle cx="291.6" cy="102.7" r="0.9" className="vga-f37 vga-fo38" />
            <polygon
                points="325.1,122.7 379.3,154 342.6,175.2 288.3,143.9"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="367.1,146.9 330.3,168.2 330.3,133.8 367.1,112.6"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f81 vga-s76"
            />
            <polygon
                points="288.3,143.9 330.3,168.2 330.3,133.8 288.3,109.5"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f87 vga-s76"
            />
            <polygon
                points="325.1,88.3 367.1,112.6 330.3,133.8 288.3,109.5"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f88 vga-s76"
            />
            <polygon points="325.1,88.3 367.1,112.6 348.7,103 306.7,78.7" className="vga-f79" />
            <polygon
                points="367.1,112.6 330.3,133.8 348.7,103"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f81 vga-s76"
            />
            <polygon points="288.3,109.5 330.3,133.8 348.7,103 306.7,78.7" className="vga-f53" />
            <polygon points="304.3,153.1 314.3,158.9 314.3,140 304.3,134.2" className="vga-f83" />
            <line
                x1="249.8"
                y1="125.5"
                x2="202.5"
                y2="152.8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="0.1 5.5"
                className="vga-s15"
            />
            <line
                x1="143"
                y1="118.4"
                x2="267.3"
                y2="190.2"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="0.1 5.5"
                className="vga-s15"
            />
            <line
                x1="143"
                y1="118.4"
                x2="132.5"
                y2="124.5"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="0.1 5.5"
                className="vga-s15"
            />
            <line
                x1="202.5"
                y1="152.8"
                x2="192"
                y2="158.9"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="0.1 5.5"
                className="vga-s15"
            />
            <line
                x1="267.3"
                y1="190.2"
                x2="256.8"
                y2="196.3"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="0.1 5.5"
                className="vga-s15"
            />
            <polygon
                points="114.9,116.6 151.7,137.8 107.9,163.1 71.2,141.9"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="146.5,134.8 102.7,160.1 102.7,157.6 146.5,132.4"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="71.2,141.9 102.7,160.1 102.7,157.6 71.2,139.5"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="114.9,114.2 146.5,132.4 102.7,157.6 71.2,139.5"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon
                points="113.7,119.7 136.5,132.9 134.6,134 111.8,120.9"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="106.4,124 122.8,133.4 120.8,134.6 104.4,125.1"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="99,128.2 118.6,139.5 116.7,140.6 97.1,129.3"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="88.7,134 111.4,147.1 102.7,152.2 79.9,139"
                fillOpacity="0.1"
                strokeWidth="1.2"
                strokeDasharray="3 2.5"
                strokeLinejoin="round"
                className="vga-f35 vga-s15"
            />
            <polygon
                points="167.5,146.9 193.7,162.1 155.2,184.3 129,169.2"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="188.5,159.1 150,181.3 150,178.9 188.5,156.6"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="129,169.2 150,181.3 150,178.9 129,166.7"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="167.5,144.5 188.5,156.6 150,178.9 129,166.7"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon
                points="166.2,150.1 178.5,157.1 176.6,158.3 164.3,151.2"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="158.9,154.3 167.7,159.4 165.8,160.5 157,155.4"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="193.7,162.1 220,177.3 181.5,199.5 155.2,184.3"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="214.7,174.2 176.2,196.5 176.2,194 214.7,171.8"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="155.2,184.3 176.2,196.5 176.2,194 155.2,181.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="193.7,159.7 214.7,171.8 176.2,194 155.2,181.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon
                points="192.5,165.2 204.8,172.3 202.8,173.4 190.6,166.3"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="185.2,169.5 194,174.6 192.1,175.7 183.2,170.6"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="239.3,188 270.8,206.2 239.3,224.4 207.7,206.2"
                fillOpacity="0.1"
                strokeWidth="1.6"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                className="vga-f35 vga-s15"
            />
            <ellipse
                cx="245.3"
                cy="206.6"
                rx="10.1"
                ry="3.6"
                filter="url(#vga-cn-1)"
                className="vga-f2 vga-fo3"
            />
            <line
                x1="239.3"
                y1="206.6"
                x2="239.3"
                y2="184.3"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="239.3" cy="184.3" r="8.5" className="vga-f35" />
            <circle cx="236.5" cy="181.4" r="2.2" className="vga-f37 vga-fo38" />
        </svg>
    );
}
