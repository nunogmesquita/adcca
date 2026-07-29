const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// --- Types ---

export interface EquipmentItem {
	id: string;
	name: string;
	category: string;
	sport: string | null;
	level: string | null;
	price: number;
	isKitItem: boolean;
	kitGroup: string | null;
	sortOrder: number;
}

export interface OrderItemDto {
	itemId: string;
	quantity: number;
}

export interface CreateEquipmentOrderRequest {
	athleteId: string;
	items: OrderItemDto[];
}

export interface EquipmentOrderResponse {
	id: string;
	athleteId: string;
	athleteName: string;
	parentId: string;
	items: { itemId: string; name: string; quantity: number; price: number }[];
	totalAmount: number;
	billingMonth: string;
	status: string;
	createdAt: string | null;
}

// --- API functions ---

export async function fetchEquipmentItems(): Promise<EquipmentItem[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/items`);
	if (!response.ok) {
		throw new Error(`Failed to fetch equipment: ${response.status}`);
	}
	return response.json();
}

export async function submitEquipmentOrder(
	request: CreateEquipmentOrderRequest,
): Promise<EquipmentOrderResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/orders`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao submeter encomenda: ${response.status}`);
	}
	return response.json();
}
