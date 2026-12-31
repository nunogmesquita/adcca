import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EquipmentOrderResponse } from "@/api/equipment";
import { printTable } from "@/components/table/ExportDialog";
import { EquipmentExportDialog } from "./EquipmentExportDialog";
import { clubOrderExport } from "./orderExport";

vi.mock("@/components/table/ExportDialog", async () => {
	const actual = await vi.importActual("@/components/table/ExportDialog");
	return {
		...actual,
		printTable: vi.fn(),
	};
});

const mockPrintTable = printTable as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const mockOrders: EquipmentOrderResponse[] = [
	{
		id: "order-1",
		athleteId: "a1",
		athleteName: "João",
		parentId: "p1",
		parentName: "Maria",
		coachId: null,
		coachName: null,
		recipientName: null,
		items: [
			{
				itemId: "item-1",
				name: "T-shirt de jogo",
				quantity: 2,
				price: 25.0,
				size: "M",
				isKitItem: true,
				kitGroup: "Futsal",
				imageUrl: "/images/equipments/t-shirt_azul_futsal.jpg",
				delivered: false,
				deliveredOn: null,
			},
			{
				itemId: "item-2",
				name: "Mochila",
				quantity: 1,
				price: 25.0,
				size: null,
				isKitItem: false,
				kitGroup: null,
				imageUrl: "/images/equipments/mochila_grande.png",
				delivered: false,
				deliveredOn: null,
			},
		],
		kits: [],
		totalAmount: 75.0,
		billingMonth: "2026-01",
		status: "PENDING",
		paymentStatus: "NOT_INVOICED",
		overrideAmount: null,
		overrideReason: null,
		createdAt: "2026-01-15T10:00:00Z",
		pickupEmailSentAt: null,
	},
];

describe("EquipmentExportDialog", () => {
	it("renders mode selection buttons", () => {
		render(
			<EquipmentExportDialog open={true} onClose={vi.fn()} {...clubOrderExport(mockOrders)} />,
		);

		expect(screen.getByText("Por encomenda")).toBeInTheDocument();
		expect(screen.getByText("Por artigo (agregado)")).toBeInTheDocument();
	});

	it("prints no pictures in per-order mode", async () => {
		const user = userEvent.setup();
		render(
			<EquipmentExportDialog open={true} onClose={vi.fn()} {...clubOrderExport(mockOrders)} />,
		);

		await user.click(screen.getByText("Imprimir"));

		expect(mockPrintTable).toHaveBeenCalledTimes(1);
		const [, columns] = mockPrintTable.mock.calls[0]!;
		expect(columns.map((c: { key: string }) => c.key)).not.toContain("imageUrl");
	});

	it("prints the pictures in per-item mode", async () => {
		const user = userEvent.setup();
		render(
			<EquipmentExportDialog open={true} onClose={vi.fn()} {...clubOrderExport(mockOrders)} />,
		);

		await user.click(screen.getByText("Por artigo (agregado)"));
		await user.click(screen.getByText("Imprimir"));

		expect(mockPrintTable).toHaveBeenCalledTimes(1);
		const [title, columns, data, imageColumns] = mockPrintTable.mock.calls[0]!;
		expect(title).toBe("Equipamentos");
		expect(imageColumns).toEqual(["imageUrl"]);

		// Columns should include imageUrl but NOT unitPrice
		const columnKeys = columns.map((c: { key: string }) => c.key);
		expect(columnKeys).toContain("imageUrl");
		expect(columnKeys).toContain("name");
		expect(columnKeys).toContain("size");
		expect(columnKeys).toContain("quantity");
		expect(columnKeys).not.toContain("unitPrice");

		// Data should have imageUrl values
		expect(data[0].imageUrl).toBe("/images/equipments/mochila_grande.png");
	});

	it("per-item CSV includes imageUrl and excludes price", async () => {
		const user = userEvent.setup();
		const createObjectURL = vi.fn().mockReturnValue("blob:url");
		const revokeObjectURL = vi.fn();
		Object.defineProperty(global, "URL", {
			value: { createObjectURL, revokeObjectURL },
			writable: true,
		});

		// The download link is real (it joins the page for Firefox); only its click is stopped.
		const clickMock = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

		render(
			<EquipmentExportDialog open={true} onClose={vi.fn()} {...clubOrderExport(mockOrders)} />,
		);

		await user.click(screen.getByText("Por artigo (agregado)"));
		await user.click(screen.getByText("Exportar CSV"));

		// Verify Blob was created with correct content
		expect(createObjectURL).toHaveBeenCalled();
		const blobArg = createObjectURL.mock.calls[0]![0];
		const csvText = await blobArg.text();

		// Header should include Imagem and not Preço
		expect(csvText).toContain("Imagem");
		expect(csvText).toContain("Artigo");
		expect(csvText).toContain("Tamanho");
		expect(csvText).toContain("Quantidade");
		expect(csvText).not.toContain("Preço unit.");

		// Data should contain image URLs
		expect(csvText).toContain("/images/equipments/");
		expect(clickMock).toHaveBeenCalledTimes(1);

		vi.restoreAllMocks();
	});

	it("per-item aggregation groups by name+size and sums quantities", async () => {
		const ordersWithDuplicates = [
			{
				...mockOrders[0]!,
				items: [
					{ ...mockOrders[0]!.items[0]!, quantity: 2 },
					{ ...mockOrders[0]!.items[0]!, quantity: 3 }, // Same item+size
				],
			},
		];
		const user = userEvent.setup();
		render(
			<EquipmentExportDialog
				open={true}
				onClose={vi.fn()}
				{...clubOrderExport(ordersWithDuplicates)}
			/>,
		);

		await user.click(screen.getByText("Por artigo (agregado)"));
		await user.click(screen.getByText("Imprimir"));

		const [, , data] = mockPrintTable.mock.calls[0]!;
		const tshirt = data.find((d: Record<string, string>) => d.name === "T-shirt de jogo");
		expect(tshirt.quantity).toBe("5"); // 2 + 3
	});
});
