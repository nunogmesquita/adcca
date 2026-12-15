import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ParentDetail } from "@/api/admin.ts";
import { CreateParentForm } from "./CreateParentForm";

const api = vi.hoisted(() => ({ createParent: vi.fn(), updateParent: vi.fn() }));
const upload = vi.hoisted(() => ({ uploadStagedDocuments: vi.fn() }));
vi.mock("@/api/admin.ts", () => api);
vi.mock("@/features/admin/shared/uploadStagedDocuments", () => upload);

const saved = { id: "p1", name: "Ana" } as ParentDetail;
const cc = new File(["x"], "cc.pdf", { type: "application/pdf" });
const LABEL = "Documento de identificação do encarregado de educação";

beforeEach(() => {
	api.createParent.mockReset().mockResolvedValue(saved);
	api.updateParent.mockReset().mockResolvedValue(saved);
	upload.uploadStagedDocuments.mockReset().mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
});

async function fillRequired() {
	const user = userEvent.setup();
	await user.type(screen.getByLabelText(/Nome/), "Ana");
	await user.type(screen.getByLabelText(/Email/), "ana@x.pt");
	await user.selectOptions(screen.getByRole("combobox"), "MAE");
	return user;
}

describe("CreateParentForm", () => {
	it("uploads the CC to the new guardian", async () => {
		const onSave = vi.fn();
		render(<CreateParentForm onSave={onSave} onCancel={vi.fn()} />);
		const user = await fillRequired();
		await user.upload(screen.getByLabelText(LABEL), cc);

		await user.click(screen.getByRole("button", { name: /Criar|Guardar/ }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith(saved));
		expect(upload.uploadStagedDocuments).toHaveBeenCalledWith("PARENT", "p1", {
			CITIZEN_CARD: cc,
		});
	});

	it("creates a guardian without a CC", async () => {
		const onSave = vi.fn();
		render(<CreateParentForm onSave={onSave} onCancel={vi.fn()} />);
		const user = await fillRequired();

		await user.click(screen.getByRole("button", { name: /Criar|Guardar/ }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith(saved));
		expect(upload.uploadStagedDocuments).not.toHaveBeenCalled();
	});

	it("keeps the guardian when the CC fails, and opens them instead of creating another", async () => {
		upload.uploadStagedDocuments.mockResolvedValue(["CITIZEN_CARD"]);
		const onSave = vi.fn();
		render(<CreateParentForm onSave={onSave} onCancel={vi.fn()} />);
		const user = await fillRequired();
		await user.upload(screen.getByLabelText(LABEL), cc);
		await user.click(screen.getByRole("button", { name: /Criar|Guardar/ }));

		expect(await screen.findByText(/não foi possível enviar/)).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();

		await user.click(screen.getByRole("button", { name: "Abrir registo" }));

		expect(onSave).toHaveBeenCalledWith(saved);
		expect(api.createParent).toHaveBeenCalledTimes(1);
	});

	it("offers no CC when editing", () => {
		render(<CreateParentForm initial={saved} onSave={vi.fn()} onCancel={vi.fn()} />);

		expect(screen.queryByLabelText(LABEL)).toBeNull();
	});
});
