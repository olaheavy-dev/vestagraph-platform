import { render, screen } from "@testing-library/react";
import { PhotoBand } from "./PhotoBand";

describe("PhotoBand", () => {
    it("shows the photo with its alt text, and no AI line of its own (D-4, FE-94)", () => {
        const { container } = render(
            <PhotoBand
                src="/images/01-terraced-street"
                widths={[800, 1600]}
                alt="Illustrative photo: a terraced street of brick houses in early evening light"
                height={440}
            />,
        );
        const img = screen.getByRole("img");
        expect(img).toHaveAccessibleName(
            "Illustrative photo: a terraced street of brick houses in early evening light",
        );
        expect(img).toHaveAttribute("src", "/images/01-terraced-street-800.jpg");
        expect(container.querySelector("source")).toHaveAttribute("type", "image/webp");
        expect(container.querySelector("source")!.getAttribute("srcset")).toBe(
            "/images/01-terraced-street-800.webp 800w, /images/01-terraced-street-1600.webp 1600w",
        );
        expect(container.querySelector("figcaption")).toBeNull();
        expect(container).not.toHaveTextContent(/AI/);
    });

    it("sets the desktop height in a variable the stylesheet reads", () => {
        const { container } = render(
            <PhotoBand src="/images/x" widths={[800]} alt="Illustrative photo: x" height={440} />,
        );
        expect(container.querySelector("figure")!.style.getPropertyValue("--photo-h-md")).toBe(
            "440px",
        );
    });
});
