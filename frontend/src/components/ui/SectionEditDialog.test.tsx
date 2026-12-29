import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DetailSection } from "./DetailSection";
import { editTitle } from "./editTitle";
import { SectionEditDialog } from "./SectionEditDialog";
import { useSectionEdit } from "./useSectionEdit";

afterEach(cleanup);

interface Props {
	saved?: { name: string } | null;
	onSave?: (draft: { name: string }) => Promise<boolean>;
	onClose?: () => void;
}

function Section({ saved = { name: "Ana" }, onSave = async () => true, onClose = vi.fn() }: Props) {
	const edit = useSectionEdit(saved);
	return (
		<>
			<DetailSection title="Dados Pessoais" onEdit={edit.open}>
				{saved?.name}
			</DetailSection>
			<SectionEditDialog
				edit={edit}
				title={editTitle("Dados Pessoais")}
				onSave={onSave}
				onClose={onClose}
			>
				{(draft, setDraft) => (
					<input
						aria-label="Nome"
						value={draft.name}
						onChange={(e) => setDraft({ ...draft, name: e.target.value })}
					/>
				)}
			</SectionEditDialog>
		</>
	);
}

const openDialog = () => userEvent.click(screen.getByRole("button", { name: /^Editar/ }));

describe("SectionEditDialog", () => {
	it("is named after its section, like the button that opens it", async () => {
		render(<Section />);
		await userEvent.click(screen.getByRole("button", { name: "Editar dados pessoais" }));
		expect(screen.getByRole("dialog", { name: "Editar dados pessoais" })).toBeInTheDocument();
	});

	it("saves what was typed and closes", async () => {
		const onSave = vi.fn(async () => true);
		const onClose = vi.fn();
		render(<Section onSave={onSave} onClose={onClose} />);
		await openDialog();
		await userEvent.type(screen.getByLabelText("Nome"), " Costa");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave).toHaveBeenCalledWith({ name: "Ana Costa" });
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(onClose).toHaveBeenCalledOnce();
	});

	it("keeps the draft when the save fails", async () => {
		render(<Section onSave={async () => false} />);
		await openDialog();
		await userEvent.type(screen.getByLabelText("Nome"), " Costa");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(screen.getByLabelText("Nome")).toHaveValue("Ana Costa");
	});

	it("asks before throwing changes away, and starts from the saved value next time", async () => {
		render(<Section />);
		await openDialog();
		await userEvent.type(screen.getByLabelText("Nome"), " Costa");
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await userEvent.click(await screen.findByRole("button", { name: "Descartar" }));

		await openDialog();
		expect(screen.getByLabelText("Nome")).toHaveValue("Ana");
	});

	it("stays closed while there is nothing to edit", async () => {
		render(<Section saved={null} />);
		await openDialog();
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
