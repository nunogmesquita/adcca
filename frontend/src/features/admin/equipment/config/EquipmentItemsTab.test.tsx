import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createEquipmentItem,
	deleteEquipmentItem,
	fetchAvailableSizes,
	fetchEquipmentItems,
	updateEquipmentItem,
	updateEquipmentShopSettings,
	uploadEquipmentImage,
} from "@/api/equipment";
import { EquipmentItemsTab } from "./EquipmentItemsTab";

vi.mock("@/api/equipment", () => ({
	NOT_IN_SHOP: { inShop: false, description: null, soldOut: false, soldOutSizes: [] },
	updateEquipmentShopSettings: vi.fn(),
	fetchEquipmentItems: vi.fn(),
	fetchAvailableSizes: vi.fn(),
	createEquipmentItem: vi.fn(),
	updateEquipmentItem: vi.fn(),
	deleteEquipmentItem: vi.fn(),
	uploadEquipmentImage: vi.fn(),
}));

const mockFetchItems = fetchEquipmentItems as ReturnType<typeof vi.fn>;
const mockFetchSizes = fetchAvailableSizes as ReturnType<typeof vi.fn>;
const mockCreateItem = createEquipmentItem as ReturnType<typeof vi.fn>;
const mockUpdateItem = updateEquipmentItem as ReturnType<typeof vi.fn>;
const mockUploadImage = uploadEquipmentImage as ReturnType<typeof vi.fn>;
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
		imageUrl: "https://s3/t-shirt.jpg",
		imageDocumentId: "doc-1",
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
		imageUrl: "https://s3/mochila.png",
		imageDocumentId: "doc-2",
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
		imageDocumentId: null,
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
			expect(screen.getByRole("button", { name: "Novo artigo" })).toBeInTheDocument();
		});

		await user.click(screen.getByRole("button", { name: "Novo artigo" }));

		expect(screen.getByLabelText(/^Nome/)).toBeInTheDocument();
		expect(screen.getByLabelText(/^Preço/)).toBeInTheDocument();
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
			imageDocumentId: null,
			availableSizes: ["M"],
			active: true,
		});
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Novo artigo" })).toBeInTheDocument();
		});

		await user.click(screen.getByRole("button", { name: "Novo artigo" }));
		await user.type(screen.getByLabelText(/^Nome/), "Novo artigo");
		await user.type(screen.getByLabelText(/^Preço/), "15");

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
			});
		});
		expect(mockUploadImage).not.toHaveBeenCalled();
		expect(mockUpdateItem).not.toHaveBeenCalled();
	});

	it("creates the item, then uploads and links the picked image", async () => {
		mockFetchItems.mockResolvedValue([]);
		mockFetchSizes.mockResolvedValue(mockSizes);
		const created = { ...mockItems[1], id: "new-item", imageUrl: null, imageDocumentId: null };
		mockCreateItem.mockResolvedValue(created);
		mockUploadImage.mockResolvedValue({ id: "doc-new" });
		mockUpdateItem.mockResolvedValue({ ...created, imageDocumentId: "doc-new" });
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);
		await user.click(await screen.findByRole("button", { name: "Novo artigo" }));
		await user.type(screen.getByLabelText(/^Nome/), "Mochila");
		await user.type(screen.getByLabelText(/^Preço/), "25");
		const file = new File(["img"], "mochila.png", { type: "image/png" });
		await user.upload(screen.getByLabelText("Imagem"), file);
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockUpdateItem).toHaveBeenCalledWith(
				"new-item",
				expect.objectContaining({ imageDocumentId: "doc-new" }),
			);
		});
		expect(mockCreateItem).toHaveBeenCalledWith(
			expect.not.objectContaining({ imageUrl: expect.anything() }),
		);
		expect(mockUploadImage).toHaveBeenCalledWith("new-item", file);
		expect(await screen.findByRole("button", { name: "Novo artigo" })).toBeInTheDocument();
	});

	it("retries a failed image upload against the created item instead of creating it again", async () => {
		mockFetchItems.mockResolvedValue([]);
		mockFetchSizes.mockResolvedValue(mockSizes);
		const created = { ...mockItems[1], id: "new-item", imageUrl: null, imageDocumentId: null };
		mockCreateItem.mockResolvedValue(created);
		mockUploadImage
			.mockRejectedValueOnce(new Error("Falhou o envio"))
			.mockResolvedValue({ id: "doc-new" });
		mockUpdateItem.mockResolvedValue({ ...created, imageDocumentId: "doc-new" });
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);
		await user.click(await screen.findByRole("button", { name: "Novo artigo" }));
		await user.type(screen.getByLabelText(/^Nome/), "Mochila");
		await user.type(screen.getByLabelText(/^Preço/), "25");
		await user.upload(
			screen.getByLabelText("Imagem"),
			new File(["img"], "mochila.png", { type: "image/png" }),
		);
		await user.click(screen.getByText("Guardar"));

		expect(await screen.findByText("Falhou o envio")).toBeInTheDocument();
		expect(screen.getByText("Editar artigo")).toBeInTheDocument();

		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockUpdateItem).toHaveBeenCalledWith(
				"new-item",
				expect.objectContaining({ imageDocumentId: "doc-new" }),
			);
		});
		expect(mockCreateItem).toHaveBeenCalledTimes(1);
	});

	it("sends removeImage when the image is removed while editing", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		mockUpdateItem.mockResolvedValue({ ...mockItems[0], imageUrl: null, imageDocumentId: null });
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);
		await user.click((await screen.findAllByText("Editar"))[0]);
		await user.click(screen.getByText("Remover"));
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockUpdateItem).toHaveBeenCalledWith(
				"item-1",
				expect.objectContaining({ removeImage: true, imageDocumentId: undefined }),
			);
		});
		expect(mockUploadImage).not.toHaveBeenCalled();
	});

	it("leaves the image unchanged when editing other fields", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		mockUpdateItem.mockResolvedValue(mockItems[0]);
		const user = userEvent.setup();

		render(<EquipmentItemsTab />);
		await user.click((await screen.findAllByText("Editar"))[0]);
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockUpdateItem).toHaveBeenCalledWith(
				"item-1",
				expect.objectContaining({ imageDocumentId: undefined, removeImage: undefined }),
			);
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

describe("EquipmentItemsTab when loading fails", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("shows the error with a retry instead of an empty list", async () => {
		mockFetchItems.mockRejectedValueOnce(new Error("down")).mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue([]);

		render(<EquipmentItemsTab />);
		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("T-shirt de jogo")).toBeInTheDocument();
	});

	it("puts an article in the Loja from its row", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		vi.mocked(updateEquipmentShopSettings).mockResolvedValue({
			...mockItems[1],
			shop: { inShop: true, description: null, soldOut: true, soldOutSizes: [] },
		});
		render(<EquipmentItemsTab />);

		await userEvent.click(await screen.findByRole("switch", { name: "Na Loja: Mochila grande" }));

		expect(updateEquipmentShopSettings).toHaveBeenCalledWith("item-2", {
			inShop: true,
			description: null,
			soldOut: false,
			soldOutSizes: [],
		});
		expect(await screen.findByText(/\(esgotado\)/)).toBeInTheDocument();
	});

	it("saves the description and the sizes sold out in the Loja", async () => {
		mockFetchItems.mockResolvedValue(mockItems);
		mockFetchSizes.mockResolvedValue(mockSizes);
		mockUpdateItem.mockResolvedValue(mockItems[0]);
		vi.mocked(updateEquipmentShopSettings).mockResolvedValue(mockItems[0]);
		const user = userEvent.setup();
		render(<EquipmentItemsTab />);
		await screen.findByText("T-shirt de jogo");

		await user.click(screen.getAllByText("Editar")[0]);
		await user.click(screen.getByRole("switch", { name: "Na Loja" }));
		await user.type(screen.getByLabelText("Descrição na Loja (opcional)"), "Algodão");
		const soldOut = screen.getByRole("group", { name: "Tamanhos esgotados na Loja" });
		await user.click(within(soldOut).getByRole("button", { name: "M" }));
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(updateEquipmentShopSettings).toHaveBeenCalledWith("item-1", {
				inShop: true,
				description: "Algodão",
				soldOut: false,
				soldOutSizes: ["M"],
			}),
		);
	});
});
