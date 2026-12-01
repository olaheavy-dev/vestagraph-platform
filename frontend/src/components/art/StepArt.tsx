// Exported from the design canvas (project boards, version 1796076865-a869); see docs/assets/README.md, "Design canvas artwork".
// Text-free by rule (AGENTS.md rule 2): words come from the page and every figure from the generated files. Colours are
// the --art-* variables in src/styles/art-palette.css, one set for light and one for dark.

const STEP_LABELS = {
    1: "A postcode box standing on a small model map, with a button block at its end",
    2: "A model neighbourhood with a home, a distance ring, place pins on posts and a small summary card",
    3: "Two printed summary pages lying side by side, with a small map and tables, and a save button",
} as const;

export type StepNumber = keyof typeof STEP_LABELS;

export const STEP_ART_LABELS = STEP_LABELS;

function StepOne() {
    return (
        <>
            <defs>
                <filter id="vga-s1-1" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="5.1" />
                </filter>
            </defs>
            <rect width="320" height="190" className="vga-f1" />
            <polygon
                points="148.2,10 307.2,101.8 171.8,180 12.8,88.2"
                className="vga-f69 vga-fo70"
            />
            <polygon
                points="114.3,29.5 273.4,121.4 264.9,126.3 105.9,34.4"
                className="vga-f71 vga-fo72"
            />
            <polygon
                points="244.6,65.7 253.1,70.6 117.7,148.7 109.2,143.9"
                className="vga-f71 vga-fo72"
            />
            <polygon points="176.9,36.4 160,46.1 160,41.3 176.9,31.5" className="vga-f73" />
            <polygon points="132.9,30.5 160,46.1 160,41.3 132.9,25.6" className="vga-f74" />
            <polygon points="149.8,15.9 176.9,31.5 160,41.3 132.9,25.6" className="vga-f50" />
            <polygon points="224.3,61.8 205.7,72.5 205.7,67.6 224.3,56.9" className="vga-f73" />
            <polygon points="171.8,53 205.7,72.5 205.7,67.6 171.8,48.1" className="vga-f74" />
            <polygon points="190.5,37.4 224.3,56.9 205.7,67.6 171.8,48.1" className="vga-f50" />
            <polygon points="281.8,98.9 264.9,108.7 264.9,103.8 281.8,94" className="vga-f73" />
            <polygon points="236.1,92.1 264.9,108.7 264.9,103.8 236.1,87.2" className="vga-f74" />
            <polygon points="253.1,77.4 281.8,94 264.9,103.8 236.1,87.2" className="vga-f50" />
            <ellipse
                cx="233.5"
                cy="112.6"
                rx="9.8"
                ry="3.5"
                filter="url(#vga-s1-1)"
                className="vga-f2 vga-fo3"
            />
            <line
                x1="227.7"
                y1="112.6"
                x2="227.7"
                y2="87.2"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="227.7" cy="87.2" r="8.2" className="vga-f35" />
            <circle cx="225.1" cy="84.4" r="2.1" className="vga-f37 vga-fo38" />
            <polygon
                points="107.5,53 249.7,135.1 220.9,151.7 78.8,69.6"
                filter="url(#vga-s1-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="214.1,114.5 185.4,131.1 185.4,120.4 214.1,103.8"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="78.8,69.6 185.4,131.1 185.4,120.4 78.8,58.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="107.5,42.2 214.1,103.8 185.4,120.4 78.8,58.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon
                points="106.7,52.3 113.1,56 103,61.9 96.5,58.2"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon
                points="116.8,58.2 123.3,61.9 113.1,67.7 106.7,64"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon
                points="127,64 133.4,67.7 123.3,73.6 116.8,69.9"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon
                points="143.9,73.8 150.4,77.5 140.2,83.4 133.8,79.7"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon
                points="154.1,79.7 160.5,83.4 150.4,89.2 143.9,85.5"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon
                points="164.2,85.5 170.7,89.2 160.5,95.1 154.1,91.4"
                fillOpacity="0.7"
                className="vga-f14"
            />
            <polygon points="177.8,91.4 179.5,92.4 165.9,100.2 164.2,99.2" className="vga-f35" />
            <polygon points="241.2,130.2 212.5,146.8 212.5,131.1 241.2,114.5" className="vga-f79" />
            <polygon points="185.4,131.1 212.5,146.8 212.5,131.1 185.4,115.5" className="vga-f55" />
            <polygon points="214.1,98.9 241.2,114.5 212.5,131.1 185.4,115.5" className="vga-f53" />
            <polygon points="88.9,97 68.6,108.7 68.6,103.8 88.9,92.1" className="vga-f73" />
            <polygon points="34.8,89.1 68.6,108.7 68.6,103.8 34.8,84.3" className="vga-f74" />
            <polygon points="55.1,72.5 88.9,92.1 68.6,103.8 34.8,84.3" className="vga-f50" />
            <polygon points="122.8,120.4 105.9,130.2 105.9,125.3 122.8,115.5" className="vga-f73" />
            <polygon points="80.5,115.5 105.9,130.2 105.9,125.3 80.5,110.6" className="vga-f74" />
            <polygon points="97.4,100.9 122.8,115.5 105.9,125.3 80.5,110.6" className="vga-f50" />
            <polygon points="188.8,156.6 170.2,167.3 170.2,162.4 188.8,151.7" className="vga-f73" />
            <polygon points="139.7,149.7 170.2,167.3 170.2,162.4 139.7,144.8" className="vga-f74" />
            <polygon points="158.3,134.1 188.8,151.7 170.2,162.4 139.7,144.8" className="vga-f50" />
        </>
    );
}

function StepTwo() {
    return (
        <>
            <defs>
                <filter id="vga-s2-1" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="4.5" />
                </filter>
            </defs>
            <rect width="320" height="190" className="vga-f1" />
            <polygon
                points="156.3,19.9 298.7,102.1 163.7,180 21.3,97.8"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon points="291.2,97.8 156.3,175.7 156.3,170.5 291.2,92.6" className="vga-f80" />
            <polygon points="21.3,97.8 156.3,175.7 156.3,170.5 21.3,92.6" className="vga-f81" />
            <polygon points="156.3,14.7 291.2,92.6 156.3,170.5 21.3,92.6" className="vga-f82" />
            <polygon
                points="55.8,72.7 190.7,150.6 183.2,154.9 48.3,77"
                className="vga-f71 vga-fo72"
            />
            <polygon
                points="178.7,27.7 186.2,32 51.3,109.9 43.8,105.6"
                className="vga-f71 vga-fo72"
            />
            <polygon
                points="220.7,114 214.5,117.2 207.5,119.9 200.1,122 192.2,123.5 184,124.5 175.7,124.8 167.4,124.5 159.3,123.5 151.4,122 143.9,119.9 137,117.2 130.8,114 125.3,110.4 120.7,106.4 117,102.1 114.3,97.6 112.7,92.9 112.1,88.1 112.7,83.3 114.3,78.6 117,74 120.7,69.7 125.3,65.7 130.8,62.1 137,58.9 143.9,56.3 151.4,54.1 159.3,52.6 167.4,51.7 175.7,51.4 184,51.7 192.2,52.6 200.1,54.1 207.5,56.3 214.5,58.9 220.7,62.1 226.2,65.7 230.8,69.7 234.5,74 237.2,78.6 238.8,83.3 239.3,88.1 238.8,92.9 237.2,97.6 234.5,102.1 230.8,106.4 226.2,110.4"
                fill="none"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                className="vga-s15"
            />
            <polygon
                points="201.2,102.8 197.7,104.6 193.8,106.1 189.5,107.3 185.1,108.2 180.4,108.7 175.7,108.9 171,108.7 166.4,108.2 161.9,107.3 157.7,106.1 153.8,104.6 150.3,102.8 147.1,100.7 144.5,98.5 142.4,96 140.9,93.5 140,90.8 139.7,88.1 140,85.4 140.9,82.7 142.4,80.1 144.5,77.7 147.1,75.4 150.3,73.4 153.8,71.6 157.7,70.1 161.9,68.8 166.4,68 171,67.4 175.7,67.3 180.4,67.4 185.1,68 189.5,68.8 193.8,70.1 197.7,71.6 201.2,73.4 204.3,75.4 207,77.7 209,80.1 210.6,82.7 211.5,85.4 211.8,88.1 211.5,90.8 210.6,93.5 209,96 207,98.5 204.3,100.7"
                fill="none"
                strokeWidth="1.2"
                opacity="0.55"
                className="vga-s15"
            />
            <polygon points="273.2,90.8 256.7,100.4 256.7,91.7 273.2,82.2" className="vga-f73" />
            <polygon points="235.7,88.2 256.7,100.4 256.7,91.7 235.7,79.6" className="vga-f74" />
            <polygon points="252.2,70.1 273.2,82.2 256.7,91.7 235.7,79.6" className="vga-f50" />
            <ellipse
                cx="186.9"
                cy="51.9"
                rx="8.7"
                ry="3.1"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <line
                x1="181.7"
                y1="51.9"
                x2="181.7"
                y2="25.9"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="181.7" cy="25.9" r="7.3" className="vga-f35" />
            <circle cx="179.4" cy="23.5" r="1.9" className="vga-f37 vga-fo38" />
            <polygon
                points="127.8,36.3 149.4,48.8 137.4,55.7 115.8,43.2"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon points="130.2,43.2 127.8,44.6 127.8,36.3 130.2,34.9" className="vga-f79" />
            <polygon points="125.4,43.2 127.8,44.6 127.8,36.3 125.4,34.9" className="vga-f56" />
            <polygon points="127.8,33.5 130.2,34.9 127.8,36.3 125.4,34.9" className="vga-f56" />
            <polygon points="139.8,34.9 127.8,41.9 127.8,28 139.8,21.1" className="vga-f79" />
            <polygon points="115.8,34.9 127.8,41.9 127.8,28 115.8,21.1" className="vga-f55" />
            <polygon points="127.8,14.2 139.8,21.1 127.8,28 115.8,21.1" className="vga-f53" />
            <polygon points="135,21.1 127.8,25.2 127.8,18.3 135,14.2" className="vga-f79" />
            <polygon points="120.6,21.1 127.8,25.2 127.8,18.3 120.6,14.2" className="vga-f55" />
            <polygon points="127.8,10 135,14.2 127.8,18.3 120.6,14.2" className="vga-f53" />
            <ellipse
                cx="228.9"
                cy="103.8"
                rx="8.7"
                ry="3.1"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <line
                x1="223.7"
                y1="103.8"
                x2="223.7"
                y2="77.9"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="223.7" cy="77.9" r="7.3" className="vga-f35" />
            <circle cx="221.4" cy="75.4" r="1.9" className="vga-f37 vga-fo38" />
            <polygon
                points="173.5,76.6 211,98.2 191.5,109.5 154,87.8"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon points="196,89.5 176.5,100.8 176.5,80 196,68.8" className="vga-f73" />
            <polygon points="154,87.8 176.5,100.8 176.5,80 154,67" className="vga-f74" />
            <polygon points="173.5,55.8 196,68.8 176.5,80 154,67" className="vga-f50" />
            <polygon points="173.5,55.8 196,68.8 186.2,62.3 163.7,49.3" className="vga-f79" />
            <polygon points="196,68.8 176.5,80 186.2,62.3" className="vga-f73" />
            <polygon points="154,67 176.5,80 186.2,62.3 163.7,49.3" className="vga-f53" />
            <polygon points="162.5,92.7 167.9,95.9 167.9,84.4 162.5,81.3" className="vga-f83" />
            <circle cx="186.2" cy="82.3" r="2.9" className="vga-f84" />
            <circle cx="185.3" cy="81.3" r="0.8" className="vga-f37 vga-fo38" />
            <ellipse
                cx="139"
                cy="103.8"
                rx="8.7"
                ry="3.1"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <line
                x1="133.8"
                y1="103.8"
                x2="133.8"
                y2="77.9"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="133.8" cy="77.9" r="7.3" className="vga-f35" />
            <circle cx="131.4" cy="75.4" r="1.9" className="vga-f37 vga-fo38" />
            <polygon
                points="141.3,132.4 180.2,154.9 157.8,167.9 118.8,145.4"
                filter="url(#vga-s2-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="175.7,152.3 153.3,165.3 153.3,162.9 175.7,149.9"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="118.8,145.4 153.3,165.3 153.3,162.9 118.8,143"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="141.3,130 175.7,149.9 153.3,162.9 118.8,143"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon
                points="140.2,134.7 167.2,150.3 165.5,151.3 138.6,135.7"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="133.9,138.4 153.3,149.6 151.7,150.5 132.3,139.3"
                fillOpacity="0.3"
                className="vga-f14"
            />
        </>
    );
}

function StepThree() {
    return (
        <>
            <defs>
                <filter id="vga-s3-1" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="6.7" />
                </filter>
            </defs>
            <rect width="320" height="190" className="vga-f1" />
            <polygon
                points="147.6,12.6 230.8,60.6 131.9,117.7 48.7,69.7"
                filter="url(#vga-s3-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="219.6,54.1 120.7,111.2 120.7,108.6 219.6,51.5"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="48.7,69.7 120.7,111.2 120.7,108.6 48.7,67.1"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="147.6,10 219.6,51.5 120.7,108.6 48.7,67.1"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon points="147.6,18.8 176.9,35.7 171.2,38.9 142,22.1" className="vga-f55" />
            <polygon points="135.3,26 191.5,58.4 157.8,77.9 101.6,45.4" className="vga-f74" />
            <polygon
                points="157.8,58.1 156.2,58.9 154.5,59.6 152.6,60.1 150.6,60.5 148.6,60.8 146.5,60.8 144.4,60.8 142.4,60.5 140.4,60.1 138.6,59.6 136.8,58.9 135.3,58.1 133.9,57.2 132.8,56.2 131.8,55.2 131.2,54 130.8,52.9 130.6,51.7 130.8,50.5 131.2,49.3 131.8,48.1 132.8,47.1 133.9,46.1 135.3,45.2 136.8,44.4 138.6,43.7 140.4,43.2 142.4,42.8 144.4,42.6 146.5,42.5 148.6,42.6 150.6,42.8 152.6,43.2 154.5,43.7 156.2,44.4 157.8,45.2 159.1,46.1 160.3,47.1 161.2,48.1 161.9,49.3 162.3,50.5 162.4,51.7 162.3,52.9 161.9,54 161.2,55.2 160.3,56.2 159.1,57.2"
                fill="none"
                strokeWidth="1.2"
                strokeDasharray="3 2.5"
                className="vga-s15"
            />
            <polygon
                points="93.7,50 149.9,82.4 147.4,83.8 91.2,51.4"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="84.3,55.4 124.7,78.8 122.2,80.2 81.8,56.8"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="74.8,60.9 124.3,89.4 121.8,90.8 72.3,62.3"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="215.1,74.9 298.2,122.9 199.3,180 116.2,132"
                filter="url(#vga-s3-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon
                points="287,116.4 188.1,173.5 188.1,170.9 287,113.8"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f75 vga-s76"
            />
            <polygon
                points="116.2,132 188.1,173.5 188.1,170.9 116.2,129.4"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f77 vga-s76"
            />
            <polygon
                points="215.1,72.3 287,113.8 188.1,170.9 116.2,129.4"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f78 vga-s76"
            />
            <polygon points="215.1,81.1 244.3,98 238.7,101.2 209.4,84.4" className="vga-f55" />
            <polygon
                points="200.5,89.5 231.9,107.7 229,109.4 197.5,91.2"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="239.8,112.3 256.6,122 253.7,123.7 236.9,113.9"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="189.2,96 220.7,114.2 217.8,115.9 186.3,97.7"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="228.6,118.7 245.4,128.5 242.5,130.2 225.6,120.4"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="178,102.5 209.4,120.7 206.5,122.4 175.1,104.2"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="217.3,125.2 234.2,135 231.2,136.7 214.4,126.9"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="166.7,109 198.2,127.2 195.3,128.9 163.8,110.7"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="206.1,131.7 222.9,141.5 220,143.1 203.2,133.4"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="155.5,115.5 187,133.7 184,135.4 152.6,117.2"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="194.8,138.2 211.7,147.9 208.8,149.6 191.9,139.9"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="144.3,122 175.7,140.2 172.8,141.8 141.3,123.7"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="183.6,144.7 200.5,154.4 197.5,156.1 180.7,146.4"
                fillOpacity="0.3"
                className="vga-f14"
            />
            <polygon
                points="44.2,95.6 107.2,132 84.7,145 21.8,108.6"
                filter="url(#vga-s3-1)"
                className="vga-f2 vga-fo3"
            />
            <polygon points="98.2,126.8 75.7,139.8 75.7,128.1 98.2,115.1" className="vga-f79" />
            <polygon points="21.8,108.6 75.7,139.8 75.7,128.1 21.8,96.9" className="vga-f55" />
            <polygon points="44.2,84 98.2,115.1 75.7,128.1 21.8,96.9" className="vga-f53" />
            <polygon points="44.9,95 78.6,114.5 75,116.5 41.3,97.1" className="vga-f85 vga-fo86" />
        </>
    );
}

const STEP_BODIES = { 1: StepOne, 2: StepTwo, 3: StepThree } as const;

/** One of the three "How it works" drawings (320 by 190). Pass the label the page wants read out. */
export function StepArt({ step, label = STEP_LABELS[step] }: { step: StepNumber; label?: string }) {
    const Body = STEP_BODIES[step];
    return (
        <svg
            role="img"
            aria-label={label}
            viewBox="0 0 320 190"
            className="block h-auto w-full rounded-2xl"
        >
            <Body />
        </svg>
    );
}
