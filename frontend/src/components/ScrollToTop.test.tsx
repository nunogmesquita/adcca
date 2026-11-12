import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScrollToTop } from "./ScrollToTop";

let scrollTo: ReturnType<typeof vi.fn>;
let scrollIntoView: ReturnType<typeof vi.fn>;

beforeEach(() => {
	scrollTo = vi.fn();
	scrollIntoView = vi.fn();
	window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
	Element.prototype.scrollIntoView =
		scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
});
afterEach(cleanup);

describe("ScrollToTop", () => {
	it("starts a page at the top", () => {
		render(
			<MemoryRouter initialEntries={["/modalidades"]}>
				<ScrollToTop />
			</MemoryRouter>,
		);

		expect(scrollTo).toHaveBeenCalledWith(0, 0);
		expect(scrollIntoView).not.toHaveBeenCalled();
	});

	it("goes to the element a #anchor names", () => {
		render(
			<MemoryRouter initialEntries={["/modalidades#chess"]}>
				<section id="chess">Xadrez</section>
				<ScrollToTop />
			</MemoryRouter>,
		);

		expect(scrollIntoView).toHaveBeenCalledTimes(1);
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("waits for a page still loading to show the element", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		render(
			<MemoryRouter initialEntries={["/modalidades#chess"]}>
				<ScrollToTop />
			</MemoryRouter>,
		);
		expect(scrollIntoView).not.toHaveBeenCalled();

		const late = document.createElement("section");
		late.id = "chess";
		document.body.append(late);
		await vi.advanceTimersByTimeAsync(50);

		expect(scrollIntoView).toHaveBeenCalledTimes(1);
		late.remove();
		vi.useRealTimers();
	});

	it("falls back to the top when the anchor never turns up", async () => {
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		render(
			<MemoryRouter initialEntries={["/modalidades#nothing"]}>
				<ScrollToTop />
			</MemoryRouter>,
		);

		await vi.advanceTimersByTimeAsync(1000);

		expect(scrollTo).toHaveBeenCalledWith(0, 0);
		vi.useRealTimers();
	});
});
