import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FestiveCrest } from "./FestiveCrest";

const crest = <img src="/x.png" alt="ADCCA" />;

describe("FestiveCrest", () => {
	afterEach(cleanup);

	it("leaves the crest alone outside a festivity", () => {
		const { container } = render(
			<FestiveCrest festivity={null} size={40}>
				{crest}
			</FestiveCrest>,
		);
		expect(container.querySelector("svg")).toBeNull();
		expect(screen.getByAltText("ADCCA")).toBeInTheDocument();
	});

	it("adds a hat at Natal and ears at Páscoa, hidden from screen readers", () => {
		const { container, rerender } = render(
			<FestiveCrest festivity="natal" size={40}>
				{crest}
			</FestiveCrest>,
		);
		expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
		rerender(
			<FestiveCrest festivity="pascoa" size={40}>
				{crest}
			</FestiveCrest>,
		);
		expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
	});

	it("is a tappable toy on the login only at Natal, kept out of the tab order", () => {
		render(
			<FestiveCrest festivity="natal" size={64} playful>
				{crest}
			</FestiveCrest>,
		);
		expect(screen.getByRole("button", { name: "Emblema da ADCCA" })).toHaveAttribute(
			"tabindex",
			"-1",
		);
	});
});
