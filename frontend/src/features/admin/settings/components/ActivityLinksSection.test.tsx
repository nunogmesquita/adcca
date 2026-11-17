import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityLinksSection } from "./ActivityLinksSection";

afterEach(cleanup);

const row = { activityId: "a1", sport: "Futsal", level: "Petizes", link: null };

function show(save = vi.fn()) {
	render(
		<ActivityLinksSection
			title="Calendários Google"
			placeholder="https://calendar.google.com/..."
			load={vi.fn().mockResolvedValue([row])}
			save={save}
		/>,
	);
	return save;
}

async function open() {
	await userEvent.click(screen.getByRole("button", { name: /Calendários Google/ }));
	await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
}

describe("ActivityLinksSection", () => {
	it("saves a link typed in an activity's row", async () => {
		const save = show(vi.fn().mockResolvedValue({ ...row, link: "https://calendar.google.com/x" }));
		await open();
		await userEvent.type(screen.getByRole("textbox"), " https://calendar.google.com/x ");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(save).toHaveBeenCalledWith("a1", "https://calendar.google.com/x");
		expect(
			await screen.findByRole("link", { name: "https://calendar.google.com/x" }),
		).toBeVisible();
	});

	it("keeps the row open and says why when the link is refused", async () => {
		show(vi.fn().mockRejectedValue(new Error("Indique um link https válido.")));
		await open();
		await userEvent.type(screen.getByRole("textbox"), "javascript:x");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(screen.getByRole("alert")).toHaveTextContent("Indique um link https válido."),
		);
		expect(screen.getByRole("textbox")).toBeInTheDocument();
	});
});
