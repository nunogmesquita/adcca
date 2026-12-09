import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonPlanDialog } from "./SeasonPlanDialog";

afterEach(cleanup);

describe("SeasonPlanDialog", () => {
	it("saves the period and objectives, with empty dates as null", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onClose = vi.fn();
		render(
			<SeasonPlanDialog
				plan={{
					competitiveStart: null,
					competitiveEnd: null,
					objectives: null,
					questions: null,
					blocks: [],
				}}
				onSave={onSave}
				onClose={onClose}
			/>,
		);
		await userEvent.type(screen.getByLabelText(/Objetivos da época/), "Subir de nível");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(onSave).toHaveBeenCalledWith({
			competitiveStart: null,
			competitiveEnd: null,
			objectives: "Subir de nível",
			questions: "",
		});
	});
});
