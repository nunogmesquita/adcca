import { fetchColoniaEnrollmentsByEdition } from "@/api/adminColonias";
import type { ColoniaEnrollmentResponse } from "@/api/colonias";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type ColoniaEnrollmentSortField =
	| "childName"
	| "childBirthDate"
	| "parentName"
	| "parentEmail"
	| "schoolYear"
	| "amount"
	| "status"
	| "createdAt";

export const COLONIA_ENROLLMENT_COLUMNS: AdminListConfig<
	ColoniaEnrollmentResponse,
	ColoniaEnrollmentSortField
>["columns"] = [
	{ key: "childName", label: "Criança", toggleable: false },
	{ key: "childBirthDate", label: "Nascimento" },
	{ key: "parentName", label: "EE" },
	{ key: "parentEmail", label: "Email EE", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar" },
	{ key: "amount", label: "Valor" },
	{ key: "status", label: "Estado" },
	{ key: "createdAt", label: "Data inscrição" },
];

export function createColoniasEnrollmentsConfig(
	editionId: string | null,
): AdminListConfig<ColoniaEnrollmentResponse, ColoniaEnrollmentSortField> {
	return {
		fetchFn: async () => {
			if (!editionId) return [];
			return fetchColoniaEnrollmentsByEdition(editionId);
		},
		columns: COLONIA_ENROLLMENT_COLUMNS,
		defaultSortField: "createdAt",
		defaultSortDir: "desc",
		searchPlaceholder: "Nome da criança ou EE...",
		useSeasons: false,
		filters: [
			{
				key: "status",
				label: "Estado",
				placeholder: "Todos",
				options: [
					{ value: "PENDING", label: "Pendente" },
					{ value: "INVOICED", label: "Faturado" },
					{ value: "CANCELLED", label: "Cancelado" },
				],
			},
		],
		matchesSearch: (e, q) =>
			e.childName.toLowerCase().includes(q) || e.parentName.toLowerCase().includes(q),
		matchesFilter: (e, key, value) => {
			switch (key) {
				case "status":
					return e.status === value;
				default:
					return true;
			}
		},
		getSortValue: (e, field) => {
			switch (field) {
				case "childName":
					return e.childName;
				case "childBirthDate":
					return e.childBirthDate;
				case "parentName":
					return e.parentName;
				case "parentEmail":
					return e.parentEmail;
				case "schoolYear":
					return e.schoolYear ?? "";
				case "amount":
					return String(e.amount).padStart(8, "0");
				case "status":
					return e.status;
				case "createdAt":
					return e.createdAt ?? "";
			}
		},
		exportMapper: (e) => ({
			childName: e.childName,
			childBirthDate: formatDate(e.childBirthDate),
			parentName: e.parentName,
			parentEmail: e.parentEmail,
			schoolYear: e.schoolYear ?? "",
			amount: `${e.amount.toFixed(2)} €`,
			status: statusLabel(e.status),
			createdAt: formatDateTime(e.createdAt),
		}),
	};
}

function statusLabel(status: string): string {
	switch (status) {
		case "PENDING":
			return "Pendente";
		case "INVOICED":
			return "Faturado";
		case "CANCELLED":
			return "Cancelado";
		default:
			return status;
	}
}

function statusBadge(status: string) {
	const colors: Record<string, string> = {
		PENDING: "bg-yellow-100 text-yellow-700",
		INVOICED: "bg-green-100 text-green-700",
		CANCELLED: "bg-red-100 text-red-700",
	};
	return (
		<span
			className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] ?? "bg-gray-100 text-gray-700"}`}
		>
			{statusLabel(status)}
		</span>
	);
}

export function renderColoniaEnrollmentCell(
	e: ColoniaEnrollmentResponse,
	field: ColoniaEnrollmentSortField,
) {
	switch (field) {
		case "childName":
			return <span className="font-medium text-gray-800">{e.childName}</span>;
		case "childBirthDate":
			return <span className="text-text-light">{formatDate(e.childBirthDate)}</span>;
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "schoolYear":
			return <span className="text-text-light">{e.schoolYear ?? "—"}</span>;
		case "amount":
			return <span className="font-medium">{e.amount.toFixed(2)} €</span>;
		case "status":
			return statusBadge(e.status);
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
