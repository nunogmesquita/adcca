import { authFetch } from "./authFetch";
import { API_BASE_URL, withQuery } from "./http";

// --- Types ---

export interface FinancialCategory {
	id: string;
	name: string;
	type: "REVENUE" | "COST";
	/** Set for the categories the app depends on: they can be renamed but not deleted. */
	systemKey: string | null;
	/** False for the revenue categories filled from paid invoices. */
	allowsManualEntries: boolean;
	createdAt: string | null;
}

export interface CreateCategoryRequest {
	name: string;
	type: "REVENUE" | "COST";
}

export interface UpdateCategoryRequest {
	name: string;
	/** Changing it moves every entry of the category to the other type. Locked on system categories. */
	type: "REVENUE" | "COST";
}

export interface FinancialEntry {
	id: string;
	categoryId: string;
	categoryName: string;
	categoryType: "REVENUE" | "COST";
	description: string;
	amount: number;
	date: string;
	isRecurring: boolean;
	recurrenceEnd: string | null;
	parentEntryId: string | null;
	coachId: string | null;
	createdAt: string | null;
	/** How many invoice files are attached. */
	attachmentCount: number;
}

export interface CreateEntryRequest {
	categoryId: string;
	description: string;
	amount: number;
	date: string;
	isRecurring: boolean;
	recurrenceEnd?: string | null;
}

export interface UpdateEntryRequest {
	categoryId?: string;
	description: string;
	amount: number;
	date: string;
	recurrenceEnd?: string | null;
}

export interface EntryFilters {
	categoryId?: string;
	type?: "REVENUE" | "COST";
	from?: string;
	to?: string;
	recurring?: boolean;
}

// --- Category API ---

export async function fetchCategories(): Promise<FinancialCategory[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/financial/categories`);
	return response.json();
}

export async function createCategory(request: CreateCategoryRequest): Promise<FinancialCategory> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/financial/categories`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateCategory(
	id: string,
	request: UpdateCategoryRequest,
): Promise<FinancialCategory> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/financial/categories/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteCategory(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/financial/categories/${id}`, {
		method: "DELETE",
	});
}

// --- Entry API ---

export async function fetchEntries(filters: EntryFilters = {}): Promise<FinancialEntry[]> {
	const { categoryId, type, from, to, recurring } = filters;
	const response = await authFetch(
		withQuery(`${API_BASE_URL}/api/v1/admin/financial/entries`, {
			categoryId,
			type,
			from,
			to,
			recurring,
		}),
	);
	return response.json();
}

export async function createEntry(request: CreateEntryRequest): Promise<FinancialEntry> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/financial/entries`, {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateEntry(
	id: string,
	request: UpdateEntryRequest,
): Promise<FinancialEntry> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/financial/entries/${id}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteEntry(id: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/financial/entries/${id}`, { method: "DELETE" });
}

export async function generateRecurring(): Promise<{ generated: number }> {
	const response = await authFetch(
		`${API_BASE_URL}/api/v1/admin/financial/entries/generate-recurring`,
		{ method: "POST" },
	);
	return response.json();
}
