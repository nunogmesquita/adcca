import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import { RefusedLines, SendProgress } from "./LiveSync";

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
