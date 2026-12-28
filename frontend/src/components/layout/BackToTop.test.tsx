import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "./BackToTop";

const scrollTo = vi.fn();
const scrolled = (y: number) =>
	act(() => {
		vi.stubGlobal("scrollY", y);
		window.dispatchEvent(new Event("scroll"));
	});
const button = () => screen.queryByRole("button", { name: "Voltar ao topo" });

beforeEach(() => {
	scrollTo.mockReset();
	vi.stubGlobal("scrollTo", scrollTo);
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	document.body.innerHTML = "";
});

describe("BackToTop", () => {
	it("shows only once the page is scrolled, and goes to the top", async () => {
		render(<BackToTop />);
		expect(button()).toBeNull();
		scrolled(900);
		await userEvent.click(button() as HTMLElement);
		expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
		scrolled(0);
		expect(button()).toBeNull();
	});

	it("stays above a bar at the bottom of the screen", () => {
		const bar = document.createElement("div");
		bar.dataset.bottomBar = "";
		bar.getBoundingClientRect = () => ({ top: window.innerHeight - 70, height: 70 }) as DOMRect;
		document.body.append(bar);
		render(<BackToTop />);
		scrolled(900);
		expect(button()).toHaveStyle({ bottom: "82px" });
	});
});
