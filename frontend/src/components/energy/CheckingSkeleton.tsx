// While the register answers: grey blocks in the shape of the dossier, never a spinner (ENERGY-09, FE-64). The shimmer stops under
// reduced motion (energy-certificate.css).
export function CheckingSkeleton() {
    return (
        <div className="epc-skeleton" data-epc-result="checking" aria-hidden="true">
            <div className="epc-skel epc-skel-strip" />
            <div className="epc-top">
                <div className="epc-skel epc-skel-card" />
                <div className="epc-skel epc-skel-card" />
            </div>
            <div className="epc-skel epc-skel-row" />
            <div className="epc-skel epc-skel-row" />
        </div>
    );
}
