import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import { ArchivedLogs, LogConflictChoice, RefusedLines, SendProgress } from "./LiveSync";

afterEach(cleanup);

describe("SendProgress", () => {
	it("says how many lines have gone", () => {
		render(<SendProgress sent={180} total={312} />);
		expect(screen.getByText("A enviar 180 de 312 linhas")).toBeInTheDocument();
	});
});

describe("RefusedLines", () => {
	const line = ev({ type: "GOAL", team: "US", outcome: "JOGADA", second: 720, athleteId: "p1" });
	const show = (onDismiss = vi.fn()) =>
		render(
			<RefusedLines
				refused={[{ line, message: "Evento inválido: atleta fora da convocatória." }]}
				players={[{ id: "p1", name: "Ana", jerseyNumber: 7 }]}
				teamName="Iniciados A"
				opponent="Académico"
				onDismiss={onDismiss}
			/>,
		);

	it("shows nothing when no line was refused", () => {
		const { container } = render(
			<RefusedLines refused={[]} players={[]} teamName="" opponent="" onDismiss={vi.fn()} />,
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("shows each line with its reason, and lets it go", async () => {
		const onDismiss = vi.fn();
		show(onDismiss);
		expect(screen.getByText("12' Iniciados A Golo (Jogada) · Ana")).toBeInTheDocument();
		expect(screen.getByText("Evento inválido: atleta fora da convocatória.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Dispensar" }));
		expect(onDismiss).toHaveBeenCalledWith(line.id);
	});
});

describe("LogConflictChoice", () => {
	const at = (recordedAt: string) => ev({ type: "FOUL", recordedAt });
	const mine = [at("2026-11-07T11:02:00Z"), at("2026-11-07T12:14:00Z")];
	const theirs = [at("2026-11-07T11:05:00Z")];

	it("shows both logs by size and time, and reports the choice", async () => {
		const onChoose = vi.fn();
		render(
			<LogConflictChoice
				conflict={{ theirs, holderName: "Rui S." }}
				mine={mine}
				onChoose={onChoose}
			/>,
		);
		expect(
			screen.getByText("Rui S. também registou este jogo noutro aparelho."),
		).toBeInTheDocument();
		const own = screen.getByRole("button", { name: /Este aparelho/ });
		expect(own).toHaveTextContent("2 linhas, de 11h02 a 12h14");
		expect(screen.getByRole("button", { name: /Aparelho de Rui S\./ })).toHaveTextContent(
			"1 linhas, de 11h05 a 11h05",
		);
		await userEvent.click(own);
		expect(onChoose).toHaveBeenCalledWith("this");
	});

	it("still reads when nobody knows whose device it was", () => {
		render(
			<LogConflictChoice conflict={{ theirs, holderName: null }} mine={mine} onChoose={vi.fn()} />,
		);
		expect(screen.getByText(/Outro treinador também registou/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Outro aparelho/ })).toBeInTheDocument();
	});
});

describe("ArchivedLogs", () => {
	const archive = {
		id: "x",
		source: "other" as const,
		holderName: "Rui S.",
		lines: [ev({ type: "FOUL", recordedAt: "2026-11-07T11:05:00Z" })],
		archivedAt: "",
	};

	it("offers to export or delete a kept log", async () => {
		const onExport = vi.fn();
		const onDelete = vi.fn();
		render(<ArchivedLogs archives={[archive]} onExport={onExport} onDelete={onDelete} />);
		expect(screen.getByText(/De Rui S\.: 1 linhas/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Exportar" }));
		expect(onExport).toHaveBeenCalledWith(archive);
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(onDelete).toHaveBeenCalledWith("x");
	});
});
