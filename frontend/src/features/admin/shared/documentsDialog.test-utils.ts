import { waitFor, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";

// ─── Shared mocks (react-router + documentDownload) ─────────────────────────

export const mockNavigate = vi.fn();
export const mockDownloadDocumentsZip = vi.fn().mockResolvedValue({ downloaded: 1, skipped: 0 });

// ─── ZIP assertion helper ───────────────────────────────────────────────────

/**
 * Asserts that the "ZIP seleção" button triggers a ZIP download with the
 * expected filename and containing the expected entry filenames.
 */
export async function expectZipDownload(expectedZipName: string, expectedEntryFilenames: string[]) {
	await waitFor(() => expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeEnabled());
	await userEvent.click(screen.getByRole("button", { name: "ZIP seleção" }));
	await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));

	const [entries, zipName] = mockDownloadDocumentsZip.mock.calls[0] as [
		{ filename: string }[],
		string,
	];
	expect(zipName).toBe(expectedZipName);
	for (const filename of expectedEntryFilenames) {
		expect(entries.map((e) => e.filename)).toContain(filename);
	}
}
