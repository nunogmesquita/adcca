import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AutosaveStatus } from "@/hooks/useAutosave";
import { AutosaveBar } from "./AutosaveBar";

afterEach(cleanup);

function show(status: AutosaveStatus, stored = true, reason: string | null = null) {
	const h = { onRetry: vi.fn(), onReload: vi.fn() };
	render(<AutosaveBar status={status} stored={stored} reason={reason} {...h} />);
	return h;
}

describe("AutosaveBar", () => {
	it("says it is saved, and nothing before there is something to save", () => {
		show("idle", false);
		expect(screen.queryByRole("status")).toBeNull();
		show("saved");
		expect(screen.getByRole("status")).toHaveTextContent("Guardado");
	});

	it("says it is saving from the moment something changes", () => {
		show("waiting");
		expect(screen.getByRole("status")).toHaveTextContent("A guardar…");
	});

	it("says why a save failed and tries again on request", async () => {
		const h = show("failed", true, "Sem ligação");
		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação");
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(h.onRetry).toHaveBeenCalled();
	});

	it("asks to load the page again after a conflict", async () => {
		const h = show("conflict");
		expect(screen.getByRole("alert")).toHaveTextContent(/alterado noutro sítio/);
		await userEvent.click(screen.getByRole("button", { name: "Recarregar plano" }));
		expect(h.onReload).toHaveBeenCalled();
	});
});
