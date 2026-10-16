import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FunctionDocSource } from "@/api/coachTeams";
import { CopyFunctionDocDialog } from "./CopyFunctionDocDialog";

afterEach(cleanup);

const sources: FunctionDocSource[] = [
	{ teamId: "t2", teamName: "Infantis A", sport: "Futsal", level: "Infantis", season: "2025/2026" },
	{ teamId: "t3", teamName: "Juvenis", sport: "Futsal", level: "Juvenis", season: "2026/2027" },
];

function show(
	loadSources = vi.fn().mockResolvedValue(sources),
	onCopy = vi.fn().mockResolvedValue(undefined),
) {
	render(<CopyFunctionDocDialog loadSources={loadSources} onCopy={onCopy} onClose={vi.fn()} />);
	return onCopy;
}

describe("CopyFunctionDocDialog", () => {
	it("lists the teams with their sport, level and season, and copies the chosen one", async () => {
		const onCopy = show();
		expect(await screen.findByText("Infantis A")).toBeInTheDocument();
		expect(screen.getByText("Futsal · Infantis · 2025/2026")).toBeInTheDocument();

		const copy = screen.getByRole("button", { name: "Copiar" });
		expect(copy).toBeDisabled();
		await userEvent.click(screen.getByRole("radio", { name: /Infantis A/ }));
		await userEvent.click(copy);
		expect(onCopy).toHaveBeenCalledWith("t2");
	});

	it("says so when no team has the document yet", async () => {
		show(vi.fn().mockResolvedValue([]));
		expect(
			await screen.findByText("Nenhuma das suas equipas, de qualquer época, tem este documento."),
		).toBeInTheDocument();
	});

	it("shows why it could not copy and stays open", async () => {
		show(vi.fn().mockResolvedValue(sources), vi.fn().mockRejectedValue(new Error("Sem permissão")));
		await userEvent.click(await screen.findByRole("radio", { name: /Juvenis/ }));
		await userEvent.click(screen.getByRole("button", { name: "Copiar" }));
		await waitFor(() => expect(screen.getByText("Sem permissão")).toBeInTheDocument());
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("shows why the teams could not be loaded", async () => {
		show(vi.fn().mockRejectedValue(new Error("Falhou")));
		expect(await screen.findByText("Falhou")).toBeInTheDocument();
	});
});
