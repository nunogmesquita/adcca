import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportSource } from "@/api/coachTeams";
import { ImportFromTeamDialog } from "./ImportFromTeamDialog";

afterEach(cleanup);

const sources: ImportSource[] = [
	{
		teamId: "a",
		teamName: "Iniciados A",
		level: "INICIADOS",
		season: "2026/2027",
		coaches: ["Rui"],
	},
	{
		teamId: "b",
		teamName: "Infantis A",
		level: "INFANTIS",
		season: "2025/2026",
		coaches: ["Ana", "Rui"],
	},
];

function show(props: Partial<React.ComponentProps<typeof ImportFromTeamDialog>> = {}) {
	const onImport = vi.fn().mockResolvedValue(undefined);
	render(
		<ImportFromTeamDialog
			loadSources={() => Promise.resolve(sources)}
			onImport={onImport}
			onClose={vi.fn()}
			hint="Traz os blocos."
			{...props}
		/>,
	);
	return onImport;
}

describe("ImportFromTeamDialog", () => {
	it("lists the teams by season with their escalão and coaches, and imports the one picked", async () => {
		const onImport = show();
		expect(await screen.findByRole("region", { name: "Época 2025/2026" })).toBeInTheDocument();
		expect(screen.getByText("INFANTIS · Ana, Rui")).toBeInTheDocument();
		const button = screen.getByRole("button", { name: "Importar" });
		expect(button).toBeDisabled();
		await userEvent.click(screen.getByRole("radio", { name: /Infantis A/ }));
		await userEvent.click(button);
		await waitFor(() => expect(onImport).toHaveBeenCalledWith(sources[1]));
		expect(screen.queryByText(/Substitui/)).toBeNull();
	});

	it("warns what it replaces and that unsaved changes are lost", async () => {
		show({ replaces: "o aquecimento", unsaved: true });
		expect(
			await screen.findByText(
				"Substitui o aquecimento desta equipa. As alterações por guardar perdem-se.",
			),
		).toBeInTheDocument();
	});

	it("keeps the dialog open with the error when the import fails", async () => {
		show({
			onImport: vi.fn().mockRejectedValue(new Error("Essa equipa não tem aquecimento próprio.")),
		});
		await userEvent.click(await screen.findByRole("radio", { name: /Iniciados A/ }));
		await userEvent.click(screen.getByRole("button", { name: "Importar" }));
		expect(await screen.findByText("Essa equipa não tem aquecimento próprio.")).toBeInTheDocument();
	});

	it("says when no team has anything to import", async () => {
		show({ loadSources: () => Promise.resolve([]) });
		expect(
			await screen.findByText(
				"Nenhuma outra equipa desta modalidade tem uma versão própria para importar.",
			),
		).toBeInTheDocument();
	});
});
