import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SuspensionSection } from "./SuspensionSection";

vi.mock("@/api/suspensions", () => ({
	fetchSuspensionsByParent: vi.fn(),
	fetchSuspensionsByAthlete: vi.fn(),
	createSuspension: vi.fn(),
	endSuspension: vi.fn(),
	deleteSuspension: vi.fn(),
}));

import {
	createSuspension,
	deleteSuspension,
	endSuspension,
	fetchSuspensionsByAthlete,
	fetchSuspensionsByParent,
} from "@/api/suspensions";

const mockFetchParent = fetchSuspensionsByParent as ReturnType<typeof vi.fn>;
const mockFetchAthlete = fetchSuspensionsByAthlete as ReturnType<typeof vi.fn>;
const mockCreate = createSuspension as ReturnType<typeof vi.fn>;
const mockEnd = endSuspension as ReturnType<typeof vi.fn>;
const mockDelete = deleteSuspension as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const activeSuspension = {
	id: "susp-1",
	parentId: "parent-1",
	parentName: "João Silva",
	athleteId: null,
	athleteName: null,
	enrollmentId: null,
	enrollmentLabel: null,
	startDate: "2025-01-01",
	endDate: null,
	reason: "Dificuldades financeiras",
	isActive: true,
	createdAt: "2025-01-01T00:00:00Z",
};

const inactiveSuspension = {
	...activeSuspension,
	id: "susp-2",
	endDate: "2025-03-01",
	isActive: false,
};

describe("SuspensionSection", () => {
	it("renders loading state initially", () => {
		mockFetchParent.mockReturnValue(new Promise(() => {}));
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("renders no active suspensions message when list is empty", async () => {
		mockFetchParent.mockResolvedValue([]);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		await waitFor(() => {
			expect(screen.getByText("Sem suspensões ativas")).toBeInTheDocument();
		});
	});

	it("renders active suspension count when suspensions exist", async () => {
		mockFetchParent.mockResolvedValue([activeSuspension]);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		await waitFor(() => {
			expect(screen.getByText("1 suspensão(ões) ativa(s)")).toBeInTheDocument();
		});
	});

	it("renders suspension card with reason and dates", async () => {
		mockFetchParent.mockResolvedValue([activeSuspension]);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		await waitFor(() => {
			expect(screen.getByText("Dificuldades financeiras")).toBeInTheDocument();
			expect(screen.getByText("Ativa")).toBeInTheDocument();
		});
	});

	it("renders history section for inactive suspensions", async () => {
		mockFetchParent.mockResolvedValue([inactiveSuspension]);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		await waitFor(() => {
			expect(screen.getByText("Histórico (1)")).toBeInTheDocument();
		});
	});

	it("calls fetchSuspensionsByAthlete for athlete target type", async () => {
		mockFetchAthlete.mockResolvedValue([]);
		render(<SuspensionSection targetType="athlete" targetId="athlete-1" />);
		await waitFor(() => {
			expect(mockFetchAthlete).toHaveBeenCalledWith("athlete-1");
		});
		expect(mockFetchParent).not.toHaveBeenCalled();
	});

	it("calls fetchSuspensionsByParent for parent target type", async () => {
		mockFetchParent.mockResolvedValue([]);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);
		await waitFor(() => {
			expect(mockFetchParent).toHaveBeenCalledWith("parent-1");
		});
	});

	it("opens create dialog and submits for parent", async () => {
		const user = userEvent.setup();
		mockFetchParent.mockResolvedValue([]);
		mockCreate.mockResolvedValue(activeSuspension);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);

		await waitFor(() => {
			expect(screen.getByText("Suspender")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Suspender"));
		expect(screen.getByText("Criar suspensão")).toBeInTheDocument();

		// Fill reason
		const reasonInput = screen.getByLabelText("Motivo *");
		await user.type(reasonInput, "Test reason");

		await user.click(screen.getByText("Criar"));

		await waitFor(() => {
			expect(mockCreate).toHaveBeenCalledWith(
				expect.objectContaining({
					parentId: "parent-1",
					reason: "Test reason",
				}),
			);
		});
	});

	it("opens create dialog with enrollment picker for athlete", async () => {
		const user = userEvent.setup();
		mockFetchAthlete.mockResolvedValue([]);
		mockCreate.mockResolvedValue(activeSuspension);
		const enrollmentOptions = [
			{ enrollmentId: "enr-1", label: "Futsal - PETIZES" },
			{ enrollmentId: "enr-2", label: "Natação - INICIADOS" },
		];
		render(
			<SuspensionSection
				targetType="athlete"
				targetId="athlete-1"
				enrollmentOptions={enrollmentOptions}
			/>,
		);

		await waitFor(() => {
			expect(screen.getByText("Suspender")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Suspender"));

		// Enrollment picker should be visible
		expect(screen.getByText("Alvo")).toBeInTheDocument();
		expect(screen.getByText("Todas as atividades (atleta)")).toBeInTheDocument();
		expect(screen.getByText("Futsal - PETIZES")).toBeInTheDocument();
		expect(screen.getByText("Natação - INICIADOS")).toBeInTheDocument();
	});

	it("submits with enrollmentId when specific enrollment selected", async () => {
		const user = userEvent.setup();
		mockFetchAthlete.mockResolvedValue([]);
		mockCreate.mockResolvedValue(activeSuspension);
		const enrollmentOptions = [{ enrollmentId: "enr-1", label: "Futsal - PETIZES" }];
		render(
			<SuspensionSection
				targetType="athlete"
				targetId="athlete-1"
				enrollmentOptions={enrollmentOptions}
			/>,
		);

		await waitFor(() => {
			expect(screen.getByText("Suspender")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Suspender"));

		// Select the enrollment
		const select = screen.getByRole("combobox");
		await user.selectOptions(select, "enr-1");

		// Fill reason
		const reasonInput = screen.getByLabelText("Motivo *");
		await user.type(reasonInput, "Enrollment suspend");

		await user.click(screen.getByText("Criar"));

		await waitFor(() => {
			expect(mockCreate).toHaveBeenCalledWith(
				expect.objectContaining({
					enrollmentId: "enr-1",
					reason: "Enrollment suspend",
				}),
			);
		});
		// Should NOT have athleteId when enrollmentId is set
		expect(mockCreate).toHaveBeenCalledWith(
			expect.not.objectContaining({ athleteId: "athlete-1" }),
		);
	});

	it("ends a suspension when end button clicked", async () => {
		const user = userEvent.setup();
		mockFetchParent.mockResolvedValue([activeSuspension]);
		mockEnd.mockResolvedValue({ ...activeSuspension, endDate: "2025-06-01", isActive: false });
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);

		await waitFor(() => {
			expect(screen.getByText("Terminar")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Terminar"));

		await waitFor(() => {
			expect(mockEnd).toHaveBeenCalledWith("susp-1");
		});
	});

	it("deletes a suspension when delete button clicked", async () => {
		const user = userEvent.setup();
		mockFetchParent.mockResolvedValue([activeSuspension]);
		mockDelete.mockResolvedValue(undefined);
		render(<SuspensionSection targetType="parent" targetId="parent-1" />);

		await waitFor(() => {
			expect(screen.getByText("Eliminar")).toBeInTheDocument();
		});

		await user.click(screen.getByText("Eliminar"));

		await waitFor(() => {
			expect(mockDelete).toHaveBeenCalledWith("susp-1");
		});
	});

	it("shows enrollment label in card when suspension has enrollmentLabel", async () => {
		const enrollmentSuspension = {
			...activeSuspension,
			enrollmentId: "enr-1",
			enrollmentLabel: "Futsal - PETIZES",
		};
		mockFetchAthlete.mockResolvedValue([enrollmentSuspension]);
		render(<SuspensionSection targetType="athlete" targetId="athlete-1" />);

		await waitFor(() => {
			expect(screen.getByText("· Futsal - PETIZES")).toBeInTheDocument();
		});
	});
});
