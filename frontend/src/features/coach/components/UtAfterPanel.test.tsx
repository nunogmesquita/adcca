import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UtAfterPanel } from "./UtAfterPanel";

afterEach(cleanup);

describe("UtAfterPanel", () => {
	it("leads to the attendance and records a review answer", async () => {
		const onChange = vi.fn();
		render(
			<MemoryRouter>
				<UtAfterPanel
					eventId="e1"
					actualMinutes=""
					prevention={{}}
					review={{ improved: 3 }}
					onChange={onChange}
				/>
			</MemoryRouter>,
		);
		expect(screen.getByRole("link", { name: "Presenças e RPE" })).toBeTruthy();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "5");
		expect(onChange).toHaveBeenCalledWith({ review: { improved: 3, enjoyed: 5 } });
	});
});
