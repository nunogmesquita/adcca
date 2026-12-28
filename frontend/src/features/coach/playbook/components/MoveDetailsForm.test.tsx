import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { MoveInput } from "@/api/coachMoves";
import type { Referencial } from "@/api/coachReferencial";
import { MoveDetailsForm } from "./MoveDetailsForm";

afterEach(cleanup);

const referencial = {
	moments: [{ code: "ESQUEMAS_TATICOS", name: "Esquemas táticos" }],
	principles: [],
	fundamentos: [],
	actions: [],
} as unknown as Referencial;

let latest: MoveInput | null = null;

function Harness({ tactic = null }: { readonly tactic?: string | null }) {
	const [value, setValue] = useState<MoveInput>({
		title: "",
		moment: "",
		tactic,
		keyPoints: [],
		frames: [],
		principles: ["p1"],
		exerciseIds: ["e1"],
		imageDocumentId: null,
		speed: 1,
	});
	latest = value;
	return <MoveDetailsForm value={value} onChange={setValue} referencial={referencial} />;
}

describe("MoveDetailsForm", () => {
	it("fills the name, momento and system, leaving what it no longer shows as it was", async () => {
		render(<Harness />);
		await userEvent.type(screen.getByLabelText("Título"), "Canto 1");
		await userEvent.selectOptions(screen.getByLabelText("Momento"), "ESQUEMAS_TATICOS");
		await userEvent.selectOptions(screen.getByLabelText("Sistema"), "3x1");
		expect(latest).toMatchObject({
			title: "Canto 1",
			moment: "ESQUEMAS_TATICOS",
			tactic: "3x1",
			principles: ["p1"],
			exerciseIds: ["e1"],
		});
		expect(screen.queryByText("Princípios")).toBeNull();
	});

	it("offers 3x1 and 4x0, and the system an older move already has", () => {
		const options = () =>
			within(screen.getByLabelText("Sistema"))
				.getAllByRole("option")
				.map((o) => o.textContent);
		const { unmount } = render(<Harness />);
		expect(options()).toEqual(["Qualquer sistema", "3x1", "4x0"]);
		unmount();
		render(<Harness tactic="5x4" />);
		expect(options()).toEqual(["Qualquer sistema", "5x4", "3x1", "4x0"]);
	});
});
