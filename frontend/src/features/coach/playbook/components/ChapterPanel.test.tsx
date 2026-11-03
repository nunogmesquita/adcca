import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testPlaybook } from "../testPlaybook";
import { ChapterPanel } from "./ChapterPanel";

afterEach(cleanup);

describe("ChapterPanel", () => {
	it("says when a chapter has no princípios yet, and saves the ones written", async () => {
		const onSave = vi.fn();
		const chapter = testPlaybook().chapters[1]!;
		render(<ChapterPanel chapter={chapter} number={4} onSave={onSave} />);
		expect(
			screen.getByRole("heading", { name: "4. Saída de bola e saída de pressão" }),
		).toBeTruthy();
		expect(screen.getByText("Ainda sem princípios.")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Editar capítulo" }));
		await userEvent.clear(screen.getByLabelText("Subtítulo"));
		await userEvent.type(screen.getByLabelText("Subtítulo"), "Sair a jogar");
		await userEvent.click(screen.getByRole("button", { name: "Concluir" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ id: "saida", subtitle: "Sair a jogar" }),
		);
	});
});
