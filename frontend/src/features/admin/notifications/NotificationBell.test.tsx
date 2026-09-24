import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/duplicateReviews", () => ({
	fetchPendingDuplicateReviews: vi.fn(),
	dismissDuplicateReview: vi.fn(),
}));

import { dismissDuplicateReview, fetchPendingDuplicateReviews } from "@/api/duplicateReviews";
import { NotificationBell } from "./NotificationBell";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const review = {
	id: "rev-1",
	newAthleteId: "new-1",
	newAthleteName: "João Silva",
	matchedAthleteId: "match-1",
	matchedAthleteName: "João P. Silva",
	createdAt: "2026-09-01T10:00:00Z",
};

function renderBell() {
	return render(
		<MemoryRouter>
			<NotificationBell />
		</MemoryRouter>,
	);
}

describe("NotificationBell", () => {
	it("shows a badge with the pending count", async () => {
		vi.mocked(fetchPendingDuplicateReviews).mockResolvedValue([review]);
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());
	});

	it("no badge when there are no pending reviews", async () => {
		vi.mocked(fetchPendingDuplicateReviews).mockResolvedValue([]);
		renderBell();
		await waitFor(() => expect(fetchPendingDuplicateReviews).toHaveBeenCalled());
		expect(screen.queryByText("1")).not.toBeInTheDocument();
	});

	it("lists both suspected athletes with links on open", async () => {
		vi.mocked(fetchPendingDuplicateReviews).mockResolvedValue([review]);
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));

		const newLink = screen.getByText("João Silva");
		const matchLink = screen.getByText("João P. Silva");
		expect(newLink.getAttribute("href")).toBe("/admin/atletas/new-1");
		expect(matchLink.getAttribute("href")).toBe("/admin/atletas/match-1");
	});

	it("dismisses a review and refreshes", async () => {
		vi.mocked(fetchPendingDuplicateReviews)
			.mockResolvedValueOnce([review])
			.mockResolvedValueOnce([]);
		vi.mocked(dismissDuplicateReview).mockResolvedValue();
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));
		await userEvent.click(screen.getByText("Dispensar (são atletas diferentes)"));

		await waitFor(() => expect(dismissDuplicateReview).toHaveBeenCalledWith("rev-1"));
	});
});
