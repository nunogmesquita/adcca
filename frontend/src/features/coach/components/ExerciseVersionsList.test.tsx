import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseVersion } from "@/api/coachLibrary";
import { ExerciseVersionsList } from "./ExerciseVersionsList";

afterEach(cleanup);

const versions: ExerciseVersion[] = [
	{ versionNo: 2, authorName: "Rita", createdAt: "2026-10-16T10:00:00Z", name: "Rondo 5x2" },
	{ versionNo: 1, authorName: null, createdAt: "2026-10-10T10:00:00Z", name: "Rondo" },
];

describe("ExerciseVersionsList", () => {
	it("lists versions newest first, marking the current one and who wrote each", () => {
		render(<ExerciseVersionsList versions={versions} currentVersion={2} onRestore={vi.fn()} />);
		expect(screen.getByText("Versão 2")).toBeInTheDocument();
		expect(screen.getByText("Atual")).toBeInTheDocument();
		expect(screen.getByText(/Rita · /)).toBeInTheDocument();
		expect(screen.getByText(/Autor desconhecido · /)).toBeInTheDocument();
		expect(screen.getAllByRole("button", { name: "Restaurar" })).toHaveLength(1);
	});

	it("restores an older version after confirming", async () => {
		const onRestore = vi.fn().mockResolvedValue(undefined);
		render(<ExerciseVersionsList versions={versions} currentVersion={2} onRestore={onRestore} />);
		await userEvent.click(screen.getByRole("button", { name: "Restaurar" }));
		expect(onRestore).not.toHaveBeenCalled();
		expect(screen.getByText("Restaurar a versão 1?")).toBeInTheDocument();
		const confirm = screen.getAllByRole("button", { name: "Restaurar" }).at(-1);
		await userEvent.click(confirm as HTMLElement);
		await waitFor(() => expect(onRestore).toHaveBeenCalledWith(1));
	});
});
