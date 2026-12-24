import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScarfBand, ScarfStrip } from "./Scarf";

afterEach(cleanup);

describe("Scarf", () => {
	it("reads the chant on the band and nothing of its drawing", () => {
		const { container } = render(<ScarfBand text="Mais, mais, mais!" />);
		expect(screen.getByText("Mais, mais, mais!")).toBeInTheDocument();
		expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("is a decoration as a strip, lying or standing", () => {
		const { container } = render(
			<>
				<ScarfStrip />
				<ScarfStrip direction="vertical" />
			</>,
		);
		const [lying, standing] = Array.from(container.children) as HTMLElement[];
		expect(lying).toHaveAttribute("aria-hidden", "true");
		expect(lying).toHaveClass("w-full");
		expect(standing).toHaveClass("w-4");
	});
});
