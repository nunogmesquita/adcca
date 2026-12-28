import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClubCrest } from "./ClubCrest";

afterEach(cleanup);

describe("ClubCrest", () => {
	it("shows the crest when the club has one", () => {
		render(<ClubCrest name="GD Fontelo" initials="GF" crestUrl="https://x/crest.png" />);
		expect(screen.getByTestId("club-crest")).toHaveAttribute("src", "https://x/crest.png");
	});

	it("puts a white circle behind the crest on a dark background", () => {
		render(<ClubCrest name="GD Fontelo" initials="GF" crestUrl="https://x/crest.png" onDark />);
		expect(screen.getByTestId("club-crest").parentElement).toHaveClass("rounded-full", "bg-white");
	});

	it("falls back to the initials", () => {
		render(<ClubCrest name="GD Fontelo" initials="GF" />);
		expect(screen.getByText("GF")).toBeInTheDocument();
	});

	it("shows ADCCA's own crest for our side", () => {
		const { container } = render(<ClubCrest ours name="ADCCA" initials="AD" />);
		expect(container.querySelector("img")).not.toBeNull();
		expect(screen.queryByText("AD")).not.toBeInTheDocument();
	});
});
