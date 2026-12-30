import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createKitGroup,
	deleteKitGroup,
	fetchEquipmentItems,
	fetchKitGroups,
	updateKitGroup,
} from "@/api/equipment";
import { EquipmentKitsTab } from "./EquipmentKitsTab";

vi.mock("@/api/equipment", () => ({
	fetchKitGroups: vi.fn(),
	fetchEquipmentItems: vi.fn(),
	createKitGroup: vi.fn(),
	updateKitGroup: vi.fn(),
	deleteKitGroup: vi.fn(),
}));

const mockFetchKitGroups = fetchKitGroups as ReturnType<typeof vi.fn>;
const mockFetchItems = fetchEquipmentItems as ReturnType<typeof vi.fn>;
const mockCreateKit = createKitGroup as ReturnType<typeof vi.fn>;
const mockDeleteKit = deleteKitGroup as ReturnType<typeof vi.fn>;
const mockUpdateKit = updateKitGroup as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const mockKits = [
	{
		name: "Futsal",
		price: 45.0,
		itemIds: ["item-1", "item-2"],
		itemQuantities: {},
		itemsTotal: 40,
		activities: [
			{ id: "a1", label: "Futsal Benjamins" },
			{ id: "a2", label: "Futsal Infantis" },
		],
	},
	{
		name: "Voleibol",
		price: 40.0,
		itemIds: ["item-3"],
		itemQuantities: {},
		itemsTotal: 25,
		activities: [],
	},
];

function item(id: string, name: string, price: number) {
	return {
		id,
		name,
		category: "Kit",
		sport: null,
		level: null,
		price,
		sortOrder: 1,
		imageUrl: null,
		availableSizes: ["S", "M"],
		active: true,
	};
}

const mockItems = [
	item("item-1", "T-shirt Futsal", 25),
	item("item-2", "Calções Futsal", 15),
	item("item-3", "T-shirt Voleibol", 25),
	item("item-4", "Mochila", 25),
];

describe("EquipmentKitsTab", () => {
	it("renders loading state initially", () => {
		mockFetchKitGroups.mockReturnValue(new Promise(() => {}));
		mockFetchItems.mockReturnValue(new Promise(() => {}));

		render(<EquipmentKitsTab />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("renders kits after loading", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		});
		expect(screen.getByText("Kit Voleibol")).toBeInTheDocument();
		expect(screen.getByText("2 kit(s)")).toBeInTheDocument();
	});

	it("shows which activities use each kit", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);

		render(<EquipmentKitsTab />);

		expect(
			await screen.findByText("Usado em: Futsal Benjamins, Futsal Infantis"),
		).toBeInTheDocument();
		expect(screen.getByText("Não usado em nenhuma atividade")).toBeInTheDocument();
	});

	it("opens create form when clicking new kit button", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await user.click(await screen.findByRole("button", { name: "Novo kit" }));

		expect(screen.getByLabelText(/^Nome do kit/)).toBeInTheDocument();
		expect(screen.getByLabelText(/^Preço do kit/)).toBeInTheDocument();
		expect(screen.queryByLabelText("Modalidade")).not.toBeInTheDocument();
	});

	it("opens edit form when clicking edit button", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Editar")[0]!);

		expect(screen.getByText("Editar kit")).toBeInTheDocument();
		// The name is pre-filled and can be changed to rename the kit.
		const nameInput = screen.getByLabelText(/^Nome do kit/) as HTMLInputElement;
		expect(nameInput.value).toBe("Futsal");
		expect(nameInput).toBeEnabled();
	});

	it("renames a kit and lists it under its new name", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockUpdateKit.mockResolvedValue({ ...mockKits[0], name: "Futsal Sénior" });
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Editar")[0]!);
		await user.clear(screen.getByLabelText(/^Nome do kit/));
		await user.type(screen.getByLabelText(/^Nome do kit/), "Futsal Sénior");
		await user.click(screen.getByText("Guardar"));

		expect(mockUpdateKit).toHaveBeenCalledWith(
			"Futsal",
			expect.objectContaining({ name: "Futsal Sénior" }),
		);
		expect(await screen.findByText("Kit Futsal Sénior")).toBeInTheDocument();
	});

	it("keeps the form open with the reason when the save fails", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockUpdateKit.mockRejectedValue(new Error("Já existe um kit com o nome Voleibol"));
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Editar")[0]!);
		await user.clear(screen.getByLabelText(/^Nome do kit/));
		await user.type(screen.getByLabelText(/^Nome do kit/), "Voleibol");
		await user.click(screen.getByText("Guardar"));

		expect(await screen.findByText("Já existe um kit com o nome Voleibol")).toBeInTheDocument();
		expect(screen.getByText("Editar kit")).toBeInTheDocument();
	});

	it("shows confirmation dialog when clicking delete", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Eliminar")[0]!);

		expect(screen.getByText("Remover kit")).toBeInTheDocument();
	});

	it("calls deleteKitGroup on confirm", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockDeleteKit.mockResolvedValue(undefined);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Eliminar")[0]!);

		// Click the confirmation button (last "Eliminar" in the dialog)
		const allDeleteButtons = screen.getAllByText("Eliminar");
		await user.click(allDeleteButtons[allDeleteButtons.length - 1]!);

		await waitFor(() => {
			expect(mockDeleteKit).toHaveBeenCalledWith("Futsal");
		});
	});

	it("says above the list why a kit was not deleted", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockDeleteKit.mockRejectedValue(new Error("O kit está em uso."));
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);
		await screen.findByText("Kit Futsal");
		await user.click(screen.getAllByText("Eliminar")[0]!);
		await user.click(screen.getAllByText("Eliminar").at(-1)!);

		expect(await screen.findByRole("alert")).toHaveTextContent("O kit está em uso.");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
	});

	it("creates a kit with the chosen items and the typed price", async () => {
		mockFetchKitGroups.mockResolvedValue([]);
		mockFetchItems.mockResolvedValue([mockItems[3]]);
		mockCreateKit.mockResolvedValue({
			name: "Dança",
			price: 30.0,
			itemIds: ["item-4"],
			itemQuantities: {},
			itemsTotal: 25,
			activities: [],
		});
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await user.click(await screen.findByRole("button", { name: "Novo kit" }));
		await user.type(screen.getByLabelText(/^Nome do kit/), "Dança");
		await user.click(screen.getByText("Mochila"));
		await user.clear(screen.getByLabelText(/^Preço do kit/));
		await user.type(screen.getByLabelText(/^Preço do kit/), "30");
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockCreateKit).toHaveBeenCalledWith({
				name: "Dança",
				price: 30,
				itemIds: ["item-4"],
				itemQuantities: {},
			});
		});
	});
});

describe("EquipmentKitsTab when loading fails", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("shows the error with a retry instead of an empty list", async () => {
		mockFetchKitGroups.mockRejectedValueOnce(new Error("down")).mockResolvedValue([]);
		mockFetchItems.mockResolvedValue([]);

		render(<EquipmentKitsTab />);
		fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		await waitFor(() => expect(mockFetchKitGroups).toHaveBeenCalledTimes(2));
		await waitFor(() =>
			expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument(),
		);
	});
});
