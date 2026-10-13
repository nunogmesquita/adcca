import { authFetch } from "@/api/authFetch";
import { confirmUpload, type DocumentInfo, requestUploadUrl, uploadFileToS3 } from "./documents";
import { API_BASE_URL, publicFetch } from "./http";

// --- Types ---

export interface EquipmentItem {
	id: string;
	name: string;
	category: string;
	sport: string | null;
	level: string | null;
	price: number;
	kitItem: boolean;
	kitGroup: string | null;
	sortOrder: number;
	/** Presigned and short-lived: render it, never store it. */
	imageUrl: string | null;
	imageDocumentId: string | null;
	availableSizes: string[] | null;
	active: boolean;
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
	pickupEmailSentAt: string | null;
}

export interface PickupEmailResult {
	sent: number;
	skipped: number;
	failed: number;
}

export interface OrderItemResponseDto {
	itemId: string;
	name: string;
	quantity: number;
	price: number;
	size: string | null;
	kitItem: boolean;
	kitGroup: string | null;
	imageUrl: string | null;
}

export interface EquipmentItemsBySportResponse {
	kits: Record<string, EquipmentItem[]>;
	kitPrices: Record<string, number>;
	extras: EquipmentItem[];
}

// --- API functions ---

/** Fetch all items (admin catalog) */
export async function fetchEquipmentItems(): Promise<EquipmentItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items`);
	return response.json();
}

/** Fetch items filtered by athlete's enrolled sports (public endpoint) */
export async function fetchEquipmentItemsForAthlete(
	athleteId: string,
): Promise<EquipmentItemsBySportResponse> {
	const response = await publicFetch(
		`${API_BASE_URL}/api/v1/equipment/items?athleteId=${athleteId}`,
	);
	return response.json();
}

/**
 * Submit an equipment order as a parent on the public page.
 *
 * Email-OTP gated: the caller must pass the verification token obtained from the OTP flow; it is
 * sent in the X-Parent-Verification header and the server enforces that the targeted athlete is
 * owned by the verified parent.
 */
export async function submitEquipmentOrder(
	request: CreateEquipmentOrderRequest,
	token?: string,
): Promise<EquipmentOrderResponse> {
	const headers: Record<string, string> = { "Content-Type": "application/json" };
	if (token) headers["X-Parent-Verification"] = token;
	const response = await publicFetch(`${API_BASE_URL}/api/v1/equipment/orders`, {
		method: "POST",
		headers,
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Fetch all equipment orders (admin) */
export async function fetchAllEquipmentOrders(params?: {
	athleteId?: string;
	parentId?: string;
	coachId?: string;
	season?: string;
}): Promise<EquipmentOrderResponse[]> {
	const searchParams = new URLSearchParams();
	if (params?.athleteId) searchParams.set("athleteId", params.athleteId);
	if (params?.parentId) searchParams.set("parentId", params.parentId);
	if (params?.coachId) searchParams.set("coachId", params.coachId);
	if (params?.season) searchParams.set("season", params.season);
	const qs = searchParams.toString();
	const suffix = qs ? `?${qs}` : "";
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders${suffix}`);
	return response.json();
}

/** Fetch a single equipment order by ID (admin) */
export async function fetchEquipmentOrderById(id: string): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}`);
	return response.json();
}

/** Update equipment order fulfillment status (admin) */
export async function updateEquipmentOrderStatus(
	id: string,
	status: string,
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/status`, {
		method: "PUT",
		body: JSON.stringify({ status }),
	});
	return response.json();
}

/** Update equipment order payment status (admin) */
export async function updateEquipmentOrderPaymentStatus(
	id: string,
	paymentStatus: string,
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/payment-status`,
		{
			method: "PUT",
			body: JSON.stringify({ paymentStatus }),
		},
	);
	return response.json();
}

/** Bulk update equipment orders status/payment (admin) */
export async function bulkUpdateEquipmentOrders(request: {
	ids: string[];
	status?: string;
	paymentStatus?: string;
}): Promise<EquipmentOrderResponse[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/bulk-update`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Send a "ready for pickup" email for a single order (admin) */
export async function sendEquipmentPickupEmail(id: string): Promise<PickupEmailResult> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/pickup-email`,
		{ method: "POST" },
	);
	return response.json();
}

/** Send "ready for pickup" emails for multiple orders (admin) */
export async function sendEquipmentPickupEmailsBulk(ids: string[]): Promise<PickupEmailResult> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/pickup-email`, {
		method: "POST",
		body: JSON.stringify({ ids }),
	});
	return response.json();
}

/** Override equipment order amount (admin) */
export async function overrideEquipmentOrderAmount(
	id: string,
	amount: number | null,
	reason: string | null,
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/override`, {
		method: "PUT",
		body: JSON.stringify({ amount, reason }),
	});
	return response.json();
}

// --- Kit Groups ---

export interface KitGroupResponse {
	name: string;
	price: number;
	sport: string | null;
	itemIds: string[];
}

/** Fetch all kit groups with prices (admin) */
export async function fetchKitGroups(): Promise<KitGroupResponse[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/kit-groups`);
	return response.json();
}

/** Update kit group price (admin) */
export async function updateKitGroupPrice(name: string, price: number): Promise<KitGroupResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/kit-groups/${encodeURIComponent(name)}/price`,
		{
			method: "PUT",
			body: JSON.stringify({ price }),
		},
	);
	return response.json();
}

/** Update an individual item's price (admin) */
export async function updateEquipmentItemPrice(id: string, price: number): Promise<EquipmentItem> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items/${id}/price`, {
		method: "PUT",
		body: JSON.stringify({ price }),
	});
	return response.json();
}

/** Update equipment order items (admin) */
export async function updateEquipmentOrderItems(
	id: string,
	items: OrderItemDto[],
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/items`, {
		method: "PUT",
		body: JSON.stringify({ items }),
	});
	return response.json();
}

// --- Item CRUD ---

export interface CreateEquipmentItemRequest {
	name: string;
	category: string;
	sport?: string | null;
	level?: string | null;
	price: number;
	availableSizes?: string[] | null;
	sortOrder?: number | null;
	imageUrl?: string | null;
}

export interface UpdateEquipmentItemRequest {
	name?: string;
	category?: string;
	sport?: string | null;
	level?: string | null;
	price?: number;
	availableSizes?: string[] | null;
	sortOrder?: number;
	imageUrl?: string | null;
	/** An uploaded EQUIPMENT_IMAGE of this item; omit to leave the image unchanged. */
	imageDocumentId?: string | null;
	removeImage?: boolean;
}

/** Fetch the global list of available sizes */
export async function fetchAvailableSizes(): Promise<string[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items/sizes`);
	return response.json();
}

/** Create a new equipment item (admin) */
export async function createEquipmentItem(
	request: CreateEquipmentItemRequest,
): Promise<EquipmentItem> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Update an existing equipment item (admin) */
export async function updateEquipmentItem(
	id: string,
	request: UpdateEquipmentItemRequest,
): Promise<EquipmentItem> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Upload an image for a saved item; link it with updateEquipmentItem({ imageDocumentId }). */
export async function uploadEquipmentImage(itemId: string, file: File): Promise<DocumentInfo> {
	const { documentId, uploadUrl } = await requestUploadUrl({
		entityType: "EQUIPMENT_ITEM",
		entityId: itemId,
		docType: "EQUIPMENT_IMAGE",
		fileName: file.name,
		contentType: file.type,
		fileSize: file.size,
	});
	await uploadFileToS3(uploadUrl, file);
	return confirmUpload(documentId);
}

/** Soft-delete an equipment item (admin) */
export async function deleteEquipmentItem(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items/${id}`, {
		method: "DELETE",
	});
}

// --- Kit Group CRUD ---

export interface CreateKitGroupRequest {
	name: string;
	price: number;
	sport: string;
	itemIds: string[];
}

export interface UpdateKitGroupRequest {
	price?: number;
	sport?: string;
	itemIds?: string[];
}

/** Create a new kit group (admin) */
export async function createKitGroup(request: CreateKitGroupRequest): Promise<KitGroupResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/kit-groups`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Update an existing kit group (admin) */
export async function updateKitGroup(
	name: string,
	request: UpdateKitGroupRequest,
): Promise<KitGroupResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/kit-groups/${encodeURIComponent(name)}`,
		{
			method: "PUT",
			body: JSON.stringify(request),
		},
	);
	return response.json();
}

/** Delete a kit group (admin) */
export async function deleteKitGroup(name: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/kit-groups/${encodeURIComponent(name)}`, {
		method: "DELETE",
	});
}
