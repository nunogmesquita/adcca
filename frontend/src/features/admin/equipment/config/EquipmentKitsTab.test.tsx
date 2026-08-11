import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentKitsTab } from "./EquipmentKitsTab";

vi.mock("@/api/equipment", () => ({
	fetchKitGroups: vi.fn(),
	fetchEquipmentItems: vi.fn(),
	createKitGroup: vi.fn(),
	updateKitGroup: vi.fn(),
	deleteKitGroup: vi.fn(),
}));

vi.mock("@/api/activities", () => ({
	fetchSports: vi.fn(),
}));

import {
	createKitGroup,
	deleteKitGroup,
	fetchEquipmentItems,
	fetchKitGroups,
	updateKitGroup,
} from "@/api/equipment";
import { fetchSports } from "@/api/activities";

const mockFetchKitGroups = fetchKitGroups as ReturnType<typeof vi.fn>;
const mockFetchItems = fetchEquipmentItems as ReturnType<typeof vi.fn>;
const mockFetchSports = fetchSports as ReturnType<typeof vi.fn>;
const mockCreateKit = createKitGroup as ReturnType<typeof vi.fn>;
const mockDeleteKit = deleteKitGroup as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const mockKits = [
	{ name: "Futsal", price: 45.0, sport: "Futsal", itemIds: ["item-1", "item-2"] },
	{ name: "Voleibol", price: 40.0, sport: "Voleibol", itemIds: ["item-3"] },
];

const mockItems = [
	{
		id: "item-1",
		name: "T-shirt Futsal",
		category: "Kit",
		sport: "Futsal",
		level: null,
		price: 25.0,
		isKitItem: true,
		kitGroup: "Futsal",
		sortOrder: 1,
		imageUrl: null,
		availableSizes: ["S", "M"],
		active: true,
	},
	{
		id: "item-2",
		name: "Calções Futsal",
		category: "Kit",
		sport: "Futsal",
		level: null,
		price: 15.0,
		isKitItem: true,
		kitGroup: "Futsal",
		sortOrder: 2,
		imageUrl: null,
		availableSizes: ["S", "M"],
		active: true,
	},
	{
		id: "item-3",
		name: "T-shirt Voleibol",
		category: "Kit",
		sport: "Voleibol",
		level: null,
		price: 25.0,
		isKitItem: true,
		kitGroup: "Voleibol",
		sortOrder: 3,
		imageUrl: null,
		availableSizes: ["S", "M"],
		active: true,
	},
	{
		id: "item-4",
		name: "Mochila",
		category: "Extra",
		sport: null,
		level: null,
		price: 25.0,
		isKitItem: false,
		kitGroup: null,
		sortOrder: 4,
		imageUrl: null,
		availableSizes: null,
		active: true,
	},
];

const mockSportsList = ["Futsal", "Voleibol", "Dança"];

describe("EquipmentKitsTab", () => {
	it("renders loading state initially", () => {
		mockFetchKitGroups.mockReturnValue(new Promise(() => {}));
		mockFetchItems.mockReturnValue(new Promise(() => {}));
		mockFetchSports.mockReturnValue(new Promise(() => {}));

		render(<EquipmentKitsTab />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("renders kits after loading", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSports.mockResolvedValue(mockSportsList);

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		});
		expect(screen.getByText("Kit Voleibol")).toBeInTheDocument();
		expect(screen.getByText("2 kit(s)")).toBeInTheDocument();
	});

	it("opens create form when clicking new kit button", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSports.mockResolvedValue(mockSportsList);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("+ Novo kit")).toBeInTheDocument();
		});

		await user.click(screen.getByText("+ Novo kit"));

		expect(screen.getByLabelText("Nome do kit")).toBeInTheDocument();
		expect(screen.getByLabelText("Preço do kit")).toBeInTheDocument();
		expect(screen.getByLabelText("Modalidade")).toBeInTheDocument();
	});

	it("opens edit form when clicking edit button", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSports.mockResolvedValue(mockSportsList);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		});

		const editButtons = screen.getAllByText("Editar");
		await user.click(editButtons[0]);

		expect(screen.getByText("Editar kit")).toBeInTheDocument();
		// Kit name input should be pre-filled and disabled
		const nameInput = screen.getByLabelText("Nome do kit") as HTMLInputElement;
		expect(nameInput.value).toBe("Futsal");
		expect(nameInput).toBeDisabled();
	});

	it("shows confirmation dialog when clicking delete", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSports.mockResolvedValue(mockSportsList);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		});

		const deleteButtons = screen.getAllByText("Eliminar");
		await user.click(deleteButtons[0]);

		expect(screen.getByText("Remover kit")).toBeInTheDocument();
	});

	it("calls deleteKitGroup on confirm", async () => {
		mockFetchKitGroups.mockResolvedValue(mockKits);
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSports.mockResolvedValue(mockSportsList);
		mockDeleteKit.mockResolvedValue(undefined);
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("Kit Futsal")).toBeInTheDocument();
		});

		const deleteButtons = screen.getAllByText("Eliminar");
		await user.click(deleteButtons[0]);

		// Click the confirmation button (last "Eliminar" in the dialog)
		const allDeleteButtons = screen.getAllByText("Eliminar");
		await user.click(allDeleteButtons[allDeleteButtons.length - 1]);

		await waitFor(() => {
			expect(mockDeleteKit).toHaveBeenCalledWith("Futsal");
		});
	});

	it("calls createKitGroup on form submit", async () => {
		mockFetchKitGroups.mockResolvedValue([]);
		mockFetchItems.mockResolvedValue([mockItems[3]]); // Only Mochila (non-kit)
		mockFetchSports.mockResolvedValue(mockSportsList);
		mockCreateKit.mockResolvedValue({
			name: "Dança",
			price: 30.0,
			sport: "Dança",
			itemIds: ["item-4"],
		});
		const user = userEvent.setup();

		render(<EquipmentKitsTab />);

		await waitFor(() => {
			expect(screen.getByText("+ Novo kit")).toBeInTheDocument();
		});

		await user.click(screen.getByText("+ Novo kit"));

		await user.type(screen.getByLabelText("Nome do kit"), "Dança");
		await user.selectOptions(screen.getByLabelText("Modalidade"), "Dança");
		await user.type(screen.getByLabelText("Preço do kit"), "30");

		// Select item
		await user.click(screen.getByText("Mochila"));

		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockCreateKit).toHaveBeenCalledWith({
				name: "Dança",
				price: 30,
				sport: "Dança",
				itemIds: ["item-4"],
			});
		});
	});
});
