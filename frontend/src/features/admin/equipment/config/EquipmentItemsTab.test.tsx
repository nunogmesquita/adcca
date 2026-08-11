import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentItemsTab } from "./EquipmentItemsTab";

vi.mock("@/api/equipment", () => ({
	fetchEquipmentItems: vi.fn(),
	fetchAvailableSizes: vi.fn(),
	createEquipmentItem: vi.fn(),
	updateEquipmentItem: vi.fn(),
	deleteEquipmentItem: vi.fn(),
}));

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
}));

import {
	createEquipmentItem,
	deleteEquipmentItem,
	fetchAvailableSizes,
	fetchEquipmentItems,
	updateEquipmentItem,
} from "@/api/equipment";

const mockFetchItems = fetchEquipmentItems as ReturnType<typeof vi.fn>;
const mockFetchSizes = fetchAvailableSizes as ReturnType<typeof vi.fn>;
const mockCreateItem = createEquipmentItem as ReturnType<typeof vi.fn>;
const _mockUpdateItem = updateEquipmentItem as ReturnType<typeof vi.fn>;
const mockDeleteItem = deleteEquipmentItem as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const mockItems = [
	{
		id: "item-1",
		name: "T-shirt de jogo",
		category: "Kit",
		sport: "Futsal",
		level: null,
		price: 25.0,
		isKitItem: true,
		kitGroup: "Futsal",
		sortOrder: 1,
		imageUrl: "/images/equipments/t-shirt_azul_futsal.jpg",
		availableSizes: ["S", "M", "L"],
		active: true,
	},
	{
		id: "item-2",
		name: "Mochila grande",
		category: "Extra",
		sport: null,
		level: null,
		price: 25.0,
		isKitItem: false,
		kitGroup: null,
		sortOrder: 2,
		imageUrl: "/images/equipments/mochila_grande.png",
		availableSizes: null,
		active: true,
	},
	{
		id: "item-3",
		name: "Item inativo",
		category: "Extra",
		sport: null,
		level: null,
		price: 10.0,
		isKitItem: false,
		kitGroup: null,
		sortOrder: 3,
		imageUrl: null,
		availableSizes: null,
		active: false,
	},
];

const mockSizes = ["S", "M", "L", "XL"];

describe("EquipmentItemsTab", () => {
	it("renders loading state initially", () => {
		mockFetchItems.mockReturnValue(new Promise(() => {}));
		mockFetchSizes.mockReturnValue(new Promise(() => {}));

		render(<EquipmentItemsTab />);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("renders active items after loading", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("T-shirt de jogo")).toBeInTheDocument();
		});
		expect(screen.getByText("Mochila grande")).toBeInTheDocument();
		expect(screen.getByText("2 artigo(s) ativo(s)")).toBeInTheDocument();
	});

	it("shows inactive items in collapsible section", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("1 artigo(s) inativo(s)")).toBeInTheDocument();
		});
	});

	it("opens create form when clicking new item button", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("+ Novo artigo")).toBeInTheDocument();
		});

		await user.click(screen.getByText("+ Novo artigo"));

		expect(screen.getByLabelText("Nome")).toBeInTheDocument();
		expect(screen.getByLabelText("Preço")).toBeInTheDocument();
	});

	it("opens edit form when clicking edit button", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("T-shirt de jogo")).toBeInTheDocument();
		});

		const editButtons = screen.getAllByText("Editar");
		await user.click(editButtons[0]);

		expect(screen.getByText("Editar artigo")).toBeInTheDocument();
		expect(screen.getByDisplayValue("T-shirt de jogo")).toBeInTheDocument();
	});

	it("shows confirmation dialog when clicking delete", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("T-shirt de jogo")).toBeInTheDocument();
		});

		const deleteButtons = screen.getAllByText("Eliminar");
		await user.click(deleteButtons[0]);

		expect(screen.getByText("Remover artigo")).toBeInTheDocument();
	});

	it("calls createEquipmentItem on form submit", async () => {
		mockFetchItems.mockResolvedValue([]);
		mockFetchSizes.mockResolvedValue(mockSizes);
		mockCreateItem.mockResolvedValue({
			id: "new-item",
			name: "Novo artigo",
			category: "Extra",
			sport: null,
			level: null,
			price: 15.0,
			isKitItem: false,
			kitGroup: null,
			sortOrder: 1,
			imageUrl: null,
			availableSizes: ["M"],
			active: true,
		});
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("+ Novo artigo")).toBeInTheDocument();
		});

		await user.click(screen.getByText("+ Novo artigo"));
		await user.type(screen.getByLabelText("Nome"), "Novo artigo");
		await user.type(screen.getByLabelText("Preço"), "15");

		// Select a size
		await user.click(screen.getByRole("button", { name: "M" }));

		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockCreateItem).toHaveBeenCalledWith({
				name: "Novo artigo",
				category: "Extra",
				sport: null,
				price: 15,
				availableSizes: ["M"],
				imageUrl: null,
			});
		});
	});

	it("calls deleteEquipmentItem on confirm", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		mockDeleteItem.mockResolvedValue(undefined);
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByText("T-shirt de jogo")).toBeInTheDocument();
		});

		const deleteButtons = screen.getAllByText("Eliminar");
		await user.click(deleteButtons[0]);

		// Confirm deletion in dialog
		const confirmButtons = screen.getAllByText("Eliminar");
		const dialogConfirmBtn = confirmButtons[confirmButtons.length - 1];
		await user.click(dialogConfirmBtn);

		await waitFor(() => {
			expect(mockDeleteItem).toHaveBeenCalledWith("item-1");
		});
	});
});
