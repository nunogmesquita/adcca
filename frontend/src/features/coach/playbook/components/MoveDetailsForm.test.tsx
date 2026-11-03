import { cleanup, render, screen } from "@testing-library/react";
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

function Harness() {
	const [value, setValue] = useState<MoveInput>({
		title: "",
		moment: "",
		tactic: null,
		keyPoints: [],
		frames: [],
		principles: [],
		exerciseIds: ["e1"],
		imageDocumentId: null,
	});
	latest = value;
	return (
		<MoveDetailsForm
			value={value}
			onChange={setValue}
			referencial={referencial}
			exerciseNames={{ e1: "3x2 com saída longa" }}
			onExerciseName={() => {}}
			imageUrl={null}
			onImageUrl={() => {}}
		/>
	);
}

describe("MoveDetailsForm", () => {
	it("fills the name, momento and system, and unlinks an exercise", async () => {
		render(<Harness />);
		await userEvent.type(screen.getByLabelText("Título"), "Canto 1");
		await userEvent.selectOptions(screen.getByLabelText("Momento"), "ESQUEMAS_TATICOS");
		await userEvent.type(screen.getByLabelText("Sistema"), "GR+3x1");
		await userEvent.click(screen.getByRole("button", { name: "Tirar 3x2 com saída longa" }));
		expect(latest).toMatchObject({
			title: "Canto 1",
			moment: "ESQUEMAS_TATICOS",
			tactic: "GR+3x1",
			exerciseIds: [],
		});
	});
});
