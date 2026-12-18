import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";

afterEach(cleanup);

describe("Avatar", () => {
	it("shows the initials without a photo", () => {
		render(<Avatar initial="AR" />);
		expect(screen.getByText("AR")).toBeInTheDocument();
	});

	it("shows the photo, not clickable by default", () => {
		render(<Avatar initial="AR" photoUrl="https://fotos/ana.jpg" alt="Ana Reis" />);
		expect(screen.getByRole("img", { name: "Ana Reis" })).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("opens an expandable photo full screen on a click", async () => {
		render(<Avatar initial="AR" photoUrl="https://fotos/ana.jpg" alt="Ana Reis" expandable />);
		await userEvent.click(screen.getByRole("button", { name: "Ver a fotografia de Ana Reis" }));
		expect(await screen.findByRole("dialog")).toBeInTheDocument();
	});

	it("has nothing to expand without a photo", () => {
		render(<Avatar initial="AR" expandable />);
		expect(screen.queryByRole("button")).toBeNull();
	});
});
