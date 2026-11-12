import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssociationSettings } from "@/api/settings";
import { LetterSignerSection } from "./LetterSignerSection";

afterEach(cleanup);

const form = {
	letterSignerName: "Ana Silva",
	letterSignerRole: "Presidente da Direção",
} as AssociationSettings;

describe("LetterSignerSection", () => {
	it("shows the current signer", () => {
		render(
			<LetterSignerSection
				form={form}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		expect(screen.getByLabelText("Nome")).toHaveValue("Ana Silva");
		expect(screen.getByLabelText("Cargo")).toHaveValue("Presidente da Direção");
	});

	it("reports a changed name", () => {
		const onChange = vi.fn();
		render(
			<LetterSignerSection
				form={form}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Rui Costa" } });

		expect(onChange).toHaveBeenCalledWith({ ...form, letterSignerName: "Rui Costa" });
	});
});
