import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FavouriteStar } from "./FavouriteStar";

afterEach(cleanup);

describe("FavouriteStar", () => {
	it("stars, and says so", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<FavouriteStar name="Rondo" favourite={false} onChange={onChange} />,
		);
		const star = screen.getByRole("button", { name: "Favorito: Rondo" });
		expect(star).toHaveAttribute("aria-pressed", "false");
		await userEvent.click(star);
		expect(onChange).toHaveBeenLastCalledWith(true);
		rerender(<FavouriteStar name="Rondo" favourite onChange={onChange} />);
		expect(star).toHaveAttribute("aria-pressed", "true");
		await userEvent.click(star);
		expect(onChange).toHaveBeenLastCalledWith(false);
	});
});
