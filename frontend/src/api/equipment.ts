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
	sortOrder: number;
	/** Presigned and short-lived: render it, never store it. */
	imageUrl: string | null;
	imageDocumentId: string | null;
	availableSizes: string[] | null;
	active: boolean;
	/** How the article shows in the public Loja; only in the admin's list. */
	shop?: ShopArticleSettings | null;
}

/** What the admin sets on an article for the public Loja. */
export interface ShopArticleSettings {
	inShop: boolean;
	description: string | null;
	soldOut: boolean;
	soldOutSizes: string[];
}

export const NOT_IN_SHOP: ShopArticleSettings = {
	inShop: false,
	description: null,
	soldOut: false,
	soldOutSizes: [],
};

export interface OrderItemDto {
	itemId: string;
	quantity: number;
	size: string | null;
}

/** One whole kit bought, with the size chosen for each of its sized items (by item id). */
export interface OrderKitDto {
	kitName: string;
	quantity?: number;
	sizes: Record<string, string | null>;
}

export interface CreateEquipmentOrderRequest {
	athleteId?: string;
	coachId?: string;
	recipientName?: string;
	/** Whole kits bought, each charged at its kit price. */
	kits?: OrderKitDto[];
	/** Items bought on their own. */
	items?: OrderItemDto[];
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
	/** Complete kits in the order, each charged at its kit-group price instead of its items'. */
	kits: OrderKitResponseDto[];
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

export interface OrderKitResponseDto {
	group: string;
	quantity: number;
	price: number;
}

export interface OrderItemResponseDto {
	itemId: string;
	name: string;
	quantity: number;
	price: number;
	size: string | null;
	isKitItem: boolean;
	kitGroup: string | null;
	imageUrl: string | null;
	/** Handed over to the athlete or coach. */
	delivered: boolean;
	/** The day it was handed over (yyyy-MM-dd); null when not delivered or not recorded. */
	deliveredOn: string | null;
}

/** A kit on offer to an athlete: bought whole, at [price], with the items it holds. */
export interface AthleteKit {
	name: string;
	price: number;
	items: EquipmentItem[];
	/** How many of an item one kit holds, by item id; an item not listed counts once. */
	itemQuantities?: Record<string, number>;
}

/** What an athlete can order: the kits of their activities, and the items sold on their own. */
export interface AthleteEquipmentResponse {
	kits: AthleteKit[];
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
): Promise<AthleteEquipmentResponse> {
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
	token: string | undefined,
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

/** Create an order for an athlete, a coach or someone else (admin) */
export async function createEquipmentOrder(
	request: CreateEquipmentOrderRequest,
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders`, {
		method: "POST",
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

/** Bulk update equipment orders' fulfillment status (admin) */
export async function bulkUpdateEquipmentOrders(request: {
	ids: string[];
	status: string;
}): Promise<EquipmentOrderResponse[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/bulk-update`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

/** Delete an equipment order (admin); refused when it is on a paid invoice. */
export async function deleteEquipmentOrder(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}`, { method: "DELETE" });
}

/** Delete several orders in one request (admin); reports the ones that could not be deleted. */
export async function bulkDeleteEquipmentOrders(ids: string[]): Promise<{
	succeeded: string[];
	failed: { id: string; message: string }[];
}> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/bulk-delete`, {
		method: "POST",
		body: JSON.stringify({ ids }),
	});
	const data: { deleted: string[]; failed: { id: string; message: string }[] } =
		await response.json();
	return { succeeded: data.deleted, failed: data.failed };
}

/** Send a "ready for pickup" email for a single order (admin) */
export async function sendEquipmentPickupEmail(
	id: string,
	lineIndexes?: number[],
): Promise<PickupEmailResult> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/pickup-email`,
		lineIndexes ? { method: "POST", body: JSON.stringify({ lineIndexes }) } : { method: "POST" },
	);
	return response.json();
}

/** Ticks (or unticks) order lines as handed over; the order's status follows (admin). */
export async function setEquipmentOrderLinesDelivered(
	id: string,
	lineIndexes: number[],
	delivered: boolean,
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/lines/delivered`,
		{ method: "PUT", body: JSON.stringify({ lineIndexes, delivered }) },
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

export interface KitActivityRef {
	id: string;
	label: string;
}

export interface KitGroupResponse {
	name: string;
	price: number;
	itemIds: string[];
	/** How many of an item one kit holds, by item id; an item not listed counts once. */
	itemQuantities: Record<string, number>;
	/** What the kit's active items cost bought one by one. */
	itemsTotal: number;
	/** The active season's activities that sell this kit. */
	activities: KitActivityRef[];
}

/** Fetch all kit groups with prices (admin) */
export async function fetchKitGroups(): Promise<KitGroupResponse[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/kit-groups`);
	return response.json();
}

/** Update equipment order items (admin) */
export async function updateEquipmentOrderItems(
	id: string,
	lines: { kits: OrderKitDto[]; items: OrderItemDto[] },
): Promise<EquipmentOrderResponse> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/orders/${id}/items`, {
		method: "PUT",
		body: JSON.stringify(lines),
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
}

export interface UpdateEquipmentItemRequest {
	name?: string;
	category?: string;
	sport?: string | null;
	level?: string | null;
	price?: number;
	availableSizes?: string[] | null;
	sortOrder?: number;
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

/** Puts an article in the public Loja or takes it out, and says what is sold out there (admin). */
export async function updateEquipmentShopSettings(
	id: string,
	settings: ShopArticleSettings,
): Promise<EquipmentItem> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/equipment/items/${id}/shop`, {
		method: "PUT",
		body: JSON.stringify(settings),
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
	itemIds: string[];
	/** How many of an item the kit holds, by item id; an item not listed counts once. */
	itemQuantities?: Record<string, number>;
}

export interface UpdateKitGroupRequest {
	/** A new name renames the kit, on its activities and past orders too. */
	name?: string;
	price?: number;
	itemIds?: string[];
	itemQuantities?: Record<string, number>;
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
