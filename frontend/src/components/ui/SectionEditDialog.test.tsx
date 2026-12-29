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
	onSave?: (draft: { name: string }) => Promise<unknown>;
}

function Section({ saved = { name: "Ana" }, onSave = async () => undefined }: Props) {
	const edit = useSectionEdit(saved);
	return (
		<>
			<DetailSection title="Dados Pessoais" onEdit={edit.open}>
				{saved?.name}
			</DetailSection>
			<SectionEditDialog
				edit={edit}
				title={editTitle("Dados Pessoais")}
				check={(draft) => (draft.name === "" ? "Falta o nome." : null)}
				onSave={onSave}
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
		const onSave = vi.fn(async () => undefined);
		render(<Section onSave={onSave} />);
		await openDialog();
		await userEvent.type(screen.getByLabelText("Nome"), " Costa");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave).toHaveBeenCalledWith({ name: "Ana Costa" });
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("checks the draft before saving it", async () => {
		const onSave = vi.fn(async () => undefined);
		render(<Section onSave={onSave} />);
		await openDialog();
		await userEvent.clear(screen.getByLabelText("Nome"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(screen.getByRole("alert")).toHaveTextContent("Falta o nome.");
		expect(onSave).not.toHaveBeenCalled();
	});

	it("keeps the draft when the save fails, and forgets the error once closed", async () => {
		render(<Section onSave={() => Promise.reject(new Error("Sem ligação."))} />);
		await openDialog();
		await userEvent.type(screen.getByLabelText("Nome"), " Costa");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação.");
		expect(screen.getByLabelText("Nome")).toHaveValue("Ana Costa");

		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await userEvent.click(await screen.findByRole("button", { name: "Descartar" }));
		await openDialog();
		expect(screen.queryByRole("alert")).toBeNull();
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
