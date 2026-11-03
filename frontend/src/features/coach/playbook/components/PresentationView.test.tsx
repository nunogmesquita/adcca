import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testPlaybook } from "../testPlaybook";
import { PresentationView } from "./PresentationView";

afterEach(cleanup);

describe("PresentationView", () => {
	it("starts at the chapter asked for and steps through a move with the keys", () => {
		render(<PresentationView playbook={testPlaybook()} startChapter={1} onExit={() => {}} />);
		expect(screen.getByRole("heading", { name: "Saída de bola e saída de pressão" })).toBeTruthy();
		const dialog = screen.getByRole("dialog");
		fireEvent.keyDown(dialog, { key: "ArrowRight" });
		expect(screen.getByRole("heading", { name: "Jogo direto no pivô" })).toBeTruthy();
		expect(screen.getByText("Passo 1 de 2.")).toBeTruthy();
		fireEvent.keyDown(dialog, { key: " " });
		expect(screen.getByText("Passe longo")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Passo 2" }).getAttribute("aria-current")).toBe(
			"step",
		);
	});

	it("jumps from the índice and leaves with Escape", async () => {
		const onExit = vi.fn();
		render(<PresentationView playbook={testPlaybook()} onExit={onExit} />);
		expect(screen.getByRole("heading", { name: "Caderno tático 2026/2027" })).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Índice do caderno" }));
		await userEvent.click(screen.getByRole("button", { name: /Identidade e estratégia/ }));
		expect(screen.getByText("Mandar no jogo")).toBeTruthy();
		fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
		expect(onExit).toHaveBeenCalled();
	});
});
