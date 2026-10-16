import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddStaffDialog } from "./AddStaffDialog";

afterEach(cleanup);

const people = [
	{ coachId: "c1", name: "Marta Reis", kind: "COACH" as const },
	{ coachId: "c2", name: "Rui Costa", kind: "STAFF" as const },
];

function show() {
	const search = vi.fn().mockResolvedValue(people);
	const onAddExisting = vi.fn().mockResolvedValue(undefined);
	const onCreate = vi.fn().mockResolvedValue(undefined);
	render(
		<AddStaffDialog
			search={search}
			onAddExisting={onAddExisting}
			onCreate={onCreate}
			onClose={vi.fn()}
		/>,
	);
	return { search, onAddExisting, onCreate };
}

describe("AddStaffDialog", () => {
	it("lists people from the club and adds the chosen one with their functions", async () => {
		const { onAddExisting } = show();
		await screen.findByText("Marta Reis");
		expect(screen.getByText("Sem acesso à app")).toBeInTheDocument();

		const add = screen.getByRole("button", { name: "Adicionar à equipa" });
		expect(add).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: /Marta Reis/ }));
		await userEvent.click(screen.getByLabelText("Treinador de guarda-redes"));
		await userEvent.click(add);

		expect(onAddExisting).toHaveBeenCalledWith("c1", [{ function: "TREINADOR_GR", label: null }]);
	});

	it("searches by what is typed", async () => {
		const { search } = show();
		await screen.findByText("Marta Reis");
		await userEvent.type(screen.getByRole("textbox", { name: "Pesquisar por nome" }), "mar");
		await waitFor(() => expect(search).toHaveBeenLastCalledWith("mar"));
	});

	it("creates a new person without a login", async () => {
		const { onCreate } = show();
		await userEvent.click(screen.getByRole("tab", { name: "Nova pessoa" }));
		await userEvent.type(screen.getByLabelText(/Nome próprio/), "Rita");
		await userEvent.type(screen.getByLabelText("Apelido"), "Gomes");
		await userEvent.type(screen.getByLabelText("Telemóvel"), "912345678");
		await userEvent.click(screen.getByLabelText("Fisioterapeuta"));
		await userEvent.click(screen.getByRole("button", { name: "Adicionar à equipa" }));

		expect(onCreate).toHaveBeenCalledWith({
			givenName: "Rita",
			familyName: "Gomes",
			phone: "912345678",
			functions: [{ function: "FISIOTERAPEUTA", label: null }],
		});
	});

	it("will not add anyone without a function", async () => {
		show();
		await screen.findByText("Marta Reis");
		await userEvent.click(screen.getByRole("button", { name: /Marta Reis/ }));
		expect(screen.getByRole("button", { name: "Adicionar à equipa" })).toBeDisabled();
	});

	it("shows why adding failed", async () => {
		const onAddExisting = vi
			.fn()
			.mockRejectedValue(new Error("Esta pessoa já pertence à equipa técnica"));
		render(
			<AddStaffDialog
				search={vi.fn().mockResolvedValue(people)}
				onAddExisting={onAddExisting}
				onCreate={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		await screen.findByText("Marta Reis");
		await userEvent.click(screen.getByRole("button", { name: /Marta Reis/ }));
		await userEvent.click(screen.getByLabelText("Delegado"));
		await act(async () => {
			await userEvent.click(screen.getByRole("button", { name: "Adicionar à equipa" }));
		});
		expect(await screen.findByText("Esta pessoa já pertence à equipa técnica")).toBeInTheDocument();
	});
});
