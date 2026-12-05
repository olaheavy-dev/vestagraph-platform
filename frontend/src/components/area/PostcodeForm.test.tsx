import { fireEvent, render, screen } from "@testing-library/react";
import { PostcodeForm } from "./PostcodeForm";

describe("PostcodeForm", () => {
    it("labels the field Postcode and starts with the initial text", () => {
        render(
            <PostcodeForm
                initial="NB1 4XY"
                onSubmit={() => {}}
                invalid={false}
                example="NB1 4XY"
            />,
        );
        expect(screen.getByLabelText("Postcode")).toHaveValue("NB1 4XY");
    });

    it("hands the text as typed to onSubmit", () => {
        const onSubmit = vi.fn();
        render(<PostcodeForm initial="" onSubmit={onSubmit} invalid={false} example="NB1 4XY" />);
        fireEvent.change(screen.getByLabelText("Postcode"), { target: { value: " nb1  4xy " } });
        fireEvent.submit(screen.getByRole("search"));
        expect(onSubmit).toHaveBeenCalledExactlyOnceWith(" nb1  4xy ");
    });

    it("shows the format message under the field, tied to it, and moves focus into it (AREA-04)", () => {
        const { rerender } = render(
            <PostcodeForm initial="NB1 4X" onSubmit={() => {}} invalid={false} example="NB1 4XY" />,
        );
        expect(screen.queryByText(/Nothing is searched/)).toBeNull();
        rerender(<PostcodeForm initial="NB1 4X" onSubmit={() => {}} invalid example="NB1 4XY" />);
        const field = screen.getByLabelText("Postcode");
        expect(field).toHaveAttribute("aria-invalid", "true");
        expect(field).toHaveFocus();
        expect(screen.getByText("Enter a full postcode, like NB1 4XY.")).toBeInTheDocument();
        expect(
            screen.getByText("Nothing is searched until the postcode is complete."),
        ).toBeInTheDocument();
        expect(field.getAttribute("aria-describedby")).toBeTruthy();
    });
});
