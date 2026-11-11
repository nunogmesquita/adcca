import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UpdateParentRequest } from "@/api/parents";
import { ParentFields as ParentForm } from "./ParentForm";

const form: UpdateParentRequest = {
	name: "Rui Silva",
	email: "rui@test.com",
	relation: "PAI",
	whatsAppConsent: false,
	coachChildDiscount: false,
};

afterEach(cleanup);

describe("ParentForm coach-child flag", () => {
	it("toggles the admin flag", async () => {
		const onChange = vi.fn();
		render(<ParentForm form={form} editing onChange={onChange} />);

		await userEvent.click(screen.getByLabelText("Desconto filho de treinador"));

		expect(onChange).toHaveBeenCalledWith({ ...form, coachChildDiscount: true });
	});

	it("explains an automatic coach match", () => {
		render(<ParentForm form={form} editing onChange={vi.fn()} coachChildAutomatic />);

		expect(screen.getByText(/treinador ativo/)).toBeTruthy();
	});

	it("shows no explanation when the flag decides", () => {
		render(<ParentForm form={form} editing onChange={vi.fn()} />);

		expect(screen.queryByText(/treinador ativo/)).toBeNull();
	});
});

describe("ParentForm for a coach", () => {
	it("leaves out NIF and CC instead of listing them as blank", () => {
		render(<ParentForm form={form} editing={false} onChange={vi.fn()} hideIdentity />);
		expect(screen.queryByText("NIF")).not.toBeInTheDocument();
		expect(screen.queryByText("CC")).not.toBeInTheDocument();
		expect(screen.getByText("Rui Silva")).toBeInTheDocument();
	});
});
