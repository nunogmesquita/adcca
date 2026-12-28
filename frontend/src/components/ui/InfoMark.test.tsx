import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { InfoMark } from "./InfoMark";

it("shows the i, hidden from screen readers, as the link around it says what it is", () => {
	const { container } = render(<InfoMark />);
	expect(container.firstElementChild).toHaveTextContent("i");
	expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
});
