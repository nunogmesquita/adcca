import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CalendarLinks } from "./CalendarLinks";

afterEach(cleanup);

const links = [
	{ sport: "Futsal", level: "Benjamins", link: "https://calendar.google.com/aaa" },
	{ sport: "Voleibol", level: "Infantis", link: "https://calendar.google.com/bbb" },
];

describe("CalendarLinks", () => {
	it("gives each calendar a full-width, tappable button that opens in a new tab", () => {
		render(<CalendarLinks links={links} />);

		const futsal = screen.getByRole("link", { name: /Futsal — Benjamins/ });
		expect(futsal).toHaveAttribute("href", "https://calendar.google.com/aaa");
		expect(futsal).toHaveAttribute("target", "_blank");
		expect(futsal).toHaveAttribute("rel", expect.stringContaining("noopener"));
		expect(futsal).toHaveClass("w-full", "min-h-11");
		expect(screen.getByRole("link", { name: /Voleibol — Infantis/ })).toBeInTheDocument();
	});

	it("renders nothing when there are no calendars", () => {
		const { container } = render(<CalendarLinks links={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
