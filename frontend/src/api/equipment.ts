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
	imageUrl: string | null;
	availableSizes: string[] | null;
}

export interface OrderItemDto {
	itemId: string;
	quantity: number;
	size: string | null;
}

export interface CreateEquipmentOrderRequest {
	athleteId?: string;
	coachId?: string;
	recipientName?: string;
	items: OrderItemDto[];
}

export interface EquipmentOrderResponse {
	id: string;
	athleteId: string | null;
	athleteName: string | null;
	parentId: string | null;
	parentName: string | null;
	coachId: string | null;
	coachName: string | null;
	recipientName: string | null;
	items: OrderItemResponseDto[];
	totalAmount: number;
	billingMonth: string;
	status: string;
	paymentStatus: string | null;
	overrideAmount: number | null;
	overrideReason: string | null;
	createdAt: string | null;
}

export interface OrderItemResponseDto {
	itemId: string;
	name: string;
	quantity: number;
	price: number;
	size: string | null;
	isKitItem: boolean;
	kitGroup: string | null;
}

export interface EquipmentItemsBySportResponse {
	kits: Record<string, EquipmentItem[]>;
	kitPrices: Record<string, number>;
	extras: EquipmentItem[];
}

// --- API functions ---

/** Fetch all items (admin catalog) */
export async function fetchEquipmentItems(): Promise<EquipmentItem[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/items`);
	if (!response.ok) {
		throw new Error(`Failed to fetch equipment: ${response.status}`);
	}
	return response.json();
}

/** Fetch items filtered by athlete's enrolled sports (public endpoint) */
export async function fetchEquipmentItemsForAthlete(
	athleteId: string,
): Promise<EquipmentItemsBySportResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/equipment/items?athleteId=${athleteId}`);
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao carregar equipamentos: ${response.status}`);
	}
	return response.json();
}

/** Submit a new equipment order */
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

/** Fetch all equipment orders (admin) */
export async function fetchAllEquipmentOrders(params?: {
	athleteId?: string;
	parentId?: string;
	coachId?: string;
}): Promise<EquipmentOrderResponse[]> {
	const searchParams = new URLSearchParams();
	if (params?.athleteId) searchParams.set("athleteId", params.athleteId);
	if (params?.parentId) searchParams.set("parentId", params.parentId);
	if (params?.coachId) searchParams.set("coachId", params.coachId);
	const qs = searchParams.toString();
	const suffix = qs ? `?${qs}` : "";
	const url = `${API_BASE_URL}/api/v1/admin/equipment/orders${suffix}`;
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Erro ao carregar encomendas: ${response.status}`);
	}
	return response.json();
}

/** Fetch a single equipment order by ID (admin) */
export async function fetchEquipmentOrderById(id: string): Promise<EquipmentOrderResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}`);
	if (!response.ok) {
		throw new Error(`Erro ao carregar encomenda: ${response.status}`);
	}
	return response.json();
}

/** Update equipment order fulfillment status (admin) */
export async function updateEquipmentOrderStatus(
	id: string,
	status: string,
): Promise<EquipmentOrderResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/status`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ status }),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar estado: ${response.status}`);
	}
	return response.json();
}

/** Update equipment order payment status (admin) */
export async function updateEquipmentOrderPaymentStatus(
	id: string,
	paymentStatus: string,
): Promise<EquipmentOrderResponse> {
	const response = await fetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/payment-status`,
		{
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ paymentStatus }),
		},
	);
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar pagamento: ${response.status}`);
	}
	return response.json();
}

/** Bulk update equipment orders status/payment (admin) */
export async function bulkUpdateEquipmentOrders(request: {
	ids: string[];
	status?: string;
	paymentStatus?: string;
}): Promise<EquipmentOrderResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/bulk-update`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(request),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar encomendas: ${response.status}`);
	}
	return response.json();
}

/** Override equipment order amount (admin) */
export async function overrideEquipmentOrderAmount(
	id: string,
	amount: number | null,
	reason: string | null,
): Promise<EquipmentOrderResponse> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/override`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ amount, reason }),
	});
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar valor: ${response.status}`);
	}
	return response.json();
}

// --- Kit Groups ---

export interface KitGroupResponse {
	name: string;
	price: number;
}

/** Fetch all kit groups with prices (admin) */
export async function fetchKitGroups(): Promise<KitGroupResponse[]> {
	const response = await fetch(`${API_BASE_URL}/api/v1/admin/equipment/kit-groups`);
	if (!response.ok) {
		throw new Error(`Erro ao carregar kits: ${response.status}`);
	}
	return response.json();
}

/** Update kit group price (admin) */
export async function updateKitGroupPrice(
	name: string,
	price: number,
): Promise<KitGroupResponse> {
	const response = await fetch(
		`${API_BASE_URL}/api/v1/admin/equipment/kit-groups/${encodeURIComponent(name)}/price`,
		{
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ price }),
		},
	);
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar preço: ${response.status}`);
	}
	return response.json();
}

/** Update equipment order items (admin) */
export async function updateEquipmentOrderItems(
	id: string,
	items: OrderItemDto[],
): Promise<EquipmentOrderResponse> {
	const response = await fetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/items`,
		{
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ items }),
		},
	);
	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.detail || `Erro ao atualizar artigos: ${response.status}`);
	}
	return response.json();
}
