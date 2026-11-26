import type { Coach } from "@/api/coaches";
import { fetchCoaches } from "@/api/coaches";
import type { DocumentType } from "@/api/documents";
import { coachKindLabel, uefaGradeLabel } from "@/components/form";
import { tptdGradeLabel } from "@/components/form/CoachLicenseFields";
import { Badge } from "@/components/ui";
import { staffFunctionLabel } from "@/features/coach/functions/staffFunctionLabel";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import type { AdminListConfig } from "../shared/useAdminList";
import {
	CoachAccountStatusBadge,
	coachAccountStatusLabel,
} from "./components/CoachAccountStatusBadge";

export type CoachSortField =
	| "name"
	| "birthDate"
	| "phone"
	| "email"
	| "sports"
	| "functions"
	| "hasAccount";

export const COACHES_COLUMNS: AdminListConfig<Coach, CoachSortField>["columns"] = [
	{ key: "name", label: t("admin.coaches.columns.name"), toggleable: false },
	{ key: "sports", card: "subtitle", label: t("admin.coaches.columns.sports") },
	{ key: "functions", card: "badge", label: t("admin.coaches.columns.functions") },
	{
		key: "birthDate",
		priority: "low",
		card: "hidden",
		label: t("admin.coaches.columns.birthDate"),
	},
	{ key: "phone", card: "hidden", label: t("admin.coaches.columns.phone") },
	{ key: "email", priority: "low", card: "hidden", label: t("admin.coaches.columns.email") },
	{ key: "hasAccount", card: "hidden", label: t("admin.coaches.columns.hasAccount") },
];

const yesNo = (value: boolean) => (value ? t("common.yes") : t("common.no"));

const EXPORTED_DOCUMENTS: { docType: DocumentType; label: () => string }[] = [
	{ docType: "PHOTO", label: () => t("admin.coaches.sections.photo") },
	{ docType: "CITIZEN_CARD", label: () => t("admin.coaches.sections.citizenCard") },
	{ docType: "CRIMINAL_RECORD", label: () => t("admin.coaches.sections.criminalRecord") },
	{ docType: "TPTD_CERTIFICATE", label: () => t("admin.coaches.sections.tptdCertificate") },
	{ docType: "UEFA_LICENSE", label: () => t("admin.coaches.sections.uefaLicense") },
	{ docType: "LINK_DECLARATION", label: () => t("admin.coaches.sections.linkDeclaration") },
	{ docType: "SBV_DIPLOMA", label: () => t("admin.coaches.sections.sbvDiploma") },
	{ docType: "SECURITY_COURSE", label: () => t("admin.coaches.sections.securityCourse") },
];

/** Beyond the table's columns; none of these are ticked by default, so pay and IBAN are a choice. */
const EXTRA_EXPORT_COLUMNS = [
	{ key: "fullName", label: t("admin.coaches.form.labelFullName") },
	{ key: "kind", label: t("admin.coaches.form.labelKind") },
	{ key: "gender", label: t("admin.shared.fieldLabels.gender") },
	{ key: "active", label: t("admin.shared.statusActive") },
	{ key: "staffRoles", label: t("admin.coaches.staffRoles.title") },
	{ key: "securityManager", label: t("admin.coaches.securityManager.label") },
	{ key: "address", label: t("coach.details.address") },
	{ key: "postalCode", label: t("coach.details.postalCode") },
	{ key: "city", label: t("coach.details.city") },
	{ key: "profession", label: t("coach.details.profession") },
	{ key: "nif", label: t("admin.coaches.form.labelNif") },
	{ key: "cc", label: t("admin.coaches.form.labelCc") },
	{ key: "ccValidity", label: t("admin.coaches.form.labelCcValidity") },
	{ key: "iban", label: t("admin.coaches.form.labelIban") },
	{ key: "monthlyPayment", label: t("admin.coaches.form.labelMonthlyPayment") },
	{ key: "tptdNumber", label: t("coach.license.tptdNumber") },
	{ key: "tptdGrade", label: t("coach.license.tptdGrade") },
	{ key: "tptdValidity", label: t("coach.license.tptdValidity") },
	{ key: "uefaGrade", label: t("coach.license.uefaGrade") },
	...EXPORTED_DOCUMENTS.map(({ docType, label }) => ({ key: docType, label: label() })),
];

/** What was chosen when creating the person: "Treinador", or the roles of a staff person. */
const functionsOf = (c: Coach): string[] =>
	c.kind === "STAFF" ? (c.staffRoles ?? []).map(staffFunctionLabel) : [coachKindLabel(c.kind)];

export const coachesConfig: AdminListConfig<Coach, CoachSortField> = {
	fetchFn: () => fetchCoaches(),
	columns: COACHES_COLUMNS,
	exportColumns: [
		...COACHES_COLUMNS.map(({ key, label }) => ({ key, label })),
		...EXTRA_EXPORT_COLUMNS,
	],
	defaultSortField: "name",
	searchPlaceholder: t("admin.coaches.searchPlaceholder"),
	filters: [
		{
			key: "sport",
			label: t("admin.coaches.filterSport"),
			placeholder: t("admin.coaches.filterSportAll"),
			id: "filter-sport",
			getOptions: (items) => {
				const s = new Set<string>();
				for (const c of items as Coach[]) for (const sp of c.sports ?? []) s.add(sp);
				return [...s].sort((a, b) => a.localeCompare(b, "pt")).map((v) => ({ value: v, label: v }));
			},
		},
	],
	// The short name too: "Carlos Fernandes" is not part of "Carlos Duarte Fernandes".
	matchesSearch: (c, q) => matchesWords(q, c.name, c.fullName, c.email),
	matchesFilter: (c, key, value) => {
		if (key === "sport") return (c.sports ?? []).includes(value);
		return true;
	},
	getSortValue: (c, field) => {
		switch (field) {
			case "name":
				return c.name;
			case "birthDate":
				return c.birthDate ?? "";
			case "phone":
				return c.phone ?? "";
			case "email":
				return c.email ?? "";
			case "sports":
				return (c.sports ?? []).join(", ");
			case "functions":
				return functionsOf(c).join(", ");
			case "hasAccount":
				return String(
					["NO_ACCOUNT", "INVITED", "PROFILE_PENDING", "ACTIVE", "INACTIVE"].indexOf(
						c.accountStatus,
					),
				);
		}
	},
	exportMapper: (c) => ({
		name: c.name,
		sports: (c.sports ?? []).join(", "),
		functions: functionsOf(c).join(", "),
		birthDate: formatDate(c.birthDate),
		phone: c.phone ?? "",
		email: c.email ?? "",
		hasAccount: coachAccountStatusLabel(c.accountStatus),
		fullName: c.fullName,
		kind: coachKindLabel(c.kind),
		gender: c.gender ? t(`data.genders.${c.gender}`) : "",
		active: yesNo(c.active),
		staffRoles: (c.staffRoles ?? []).map(staffFunctionLabel).join(", "),
		securityManager: yesNo(c.securityManager),
		address: c.address ?? "",
		postalCode: c.postalCode ?? "",
		city: c.city ?? "",
		profession: c.profession ?? "",
		nif: c.nif ?? "",
		cc: c.cc ?? "",
		ccValidity: formatDate(c.ccValidity),
		iban: c.iban ?? "",
		// A comma, so a Portuguese spreadsheet reads it as a number.
		monthlyPayment: c.monthlyPayment?.toFixed(2).replace(".", ",") ?? "",
		tptdNumber: c.tptdNumber ?? "",
		tptdGrade: c.tptdGrade ? tptdGradeLabel(c.tptdGrade) : "",
		tptdValidity: formatDate(c.tptdValidity),
		uefaGrade: c.uefaGrade ? uefaGradeLabel(c.uefaGrade) : "",
		...Object.fromEntries(
			EXPORTED_DOCUMENTS.map(({ docType }) => [
				docType,
				yesNo((c.documentTypes ?? []).includes(docType)),
			]),
		),
	}),
};

/** The line under a person's photo: what they do, then their sports. */
export function coachPhotoSubtitle(c: Coach): string {
	return [functionsOf(c).join(", "), (c.sports ?? []).join(", ")].filter(Boolean).join(" · ");
}

export function renderCoachCell(c: Coach, field: CoachSortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-on-surface">{c.name}</span>;
		case "birthDate":
			return c.birthDate ? (
				<span className="text-text-light">{formatDate(c.birthDate)}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return c.phone ?? <span className="text-text-light">—</span>;
		case "email":
			return c.email ? (
				<span className="text-text-light">{c.email}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "sports":
			return (c.sports ?? []).length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{(c.sports ?? []).map((s) => (
						<Badge key={s}>{s}</Badge>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
		case "functions":
			return <span className="text-text-light">{functionsOf(c).join(", ") || "—"}</span>;
		case "hasAccount":
			return c.kind === "STAFF" ? (
				<span className="text-xs text-text-light">{t("admin.coaches.account.staff")}</span>
			) : (
				<CoachAccountStatusBadge status={c.accountStatus} />
			);
	}
}
