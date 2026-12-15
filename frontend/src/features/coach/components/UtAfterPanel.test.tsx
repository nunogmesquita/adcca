import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UtAfterPanel } from "./UtAfterPanel";

afterEach(cleanup);

describe("UtAfterPanel", () => {
	it("leads to the attendance and records how long the session really was", async () => {
		const onChange = vi.fn();
		render(
			<MemoryRouter>
				<UtAfterPanel eventId="ev1" actualMinutes="" onChange={onChange} />
			</MemoryRouter>,
		);
		expect(screen.getByRole("link", { name: "Presenças e RPE" })).toHaveAttribute(
			"href",
			"/presencas/ev1",
		);
		await userEvent.type(screen.getByLabelText("Duração real (min)"), "9");
		expect(onChange).toHaveBeenLastCalledWith("9");
	});

	it("asks no prevention log or review questions", () => {
		render(
			<MemoryRouter>
				<UtAfterPanel eventId="ev1" actualMinutes="90" onChange={vi.fn()} />
			</MemoryRouter>,
		);
		expect(screen.queryByText(/Prevenção de lesões/)).toBeNull();
		expect(screen.queryByText(/Revisão rápida/)).toBeNull();
	});
});
