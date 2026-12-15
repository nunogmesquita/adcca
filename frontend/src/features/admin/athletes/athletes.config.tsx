import type { AthleteListItem } from "@/api/athletes";
import { fetchAthletes } from "@/api/athletes";
import { ArchivedBadge, Badge } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentLabel } from "@/utils/idDocuments";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { formatSchoolYear } from "@/utils/schoolYear";
import { shortName } from "@/utils/shortName";
import type { AdminListConfig } from "../shared/useAdminList";

/** "cc" filter value for athletes in the CC-expiry alert; also the ?cc= value the bell links to. */
export const CC_ALERT_FILTER = "alert";

export type AthleteSortField =
	| "name"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "enrollmentCount"
	| "activeSports"
	| "siblingCount"
	| "totalMonthlyFee";

export const ATHLETES_COLUMNS: AdminListConfig<AthleteListItem, AthleteSortField>["columns"] = [
	{ key: "name", label: t("admin.athletes.columns.name"), toggleable: false },
	{
		key: "birthDate",
		priority: "low",
		card: "hidden",
		label: t("admin.athletes.columns.birthDate"),
	},
	{ key: "gender", label: t("admin.athletes.columns.gender"), defaultVisible: false },
	{
		key: "schoolYear",
		card: "hidden",
		priority: "low",
		label: t("admin.athletes.columns.schoolYear"),
	},
	{ key: "phone", label: t("admin.athletes.columns.phone"), defaultVisible: false },
	{
		key: "isCaldinhasStudent",
		label: t("admin.athletes.columns.isCaldinhasStudent"),
		defaultVisible: false,
	},
	{ key: "parentName", card: "hidden", label: t("admin.athletes.columns.parentName") },
	{ key: "parentEmail", label: t("admin.athletes.columns.parentEmail"), defaultVisible: false },
	{ key: "activeSports", card: "badge", label: t("admin.athletes.columns.activeSports") },
	{ key: "enrollmentCount", priority: "low", label: t("admin.athletes.columns.enrollmentCount") },
	{ key: "siblingCount", priority: "low", label: t("admin.athletes.columns.siblingCount") },
	{ key: "totalMonthlyFee", card: "amount", label: t("admin.athletes.columns.totalMonthlyFee") },
];

const yesNo = (value: boolean) => (value ? t("common.yes") : t("common.no"));

/** The athlete's documents the export says Sim/Não for. */
const EXPORTED_DOCUMENTS = [
	{ docType: "PHOTO", label: () => t("admin.athletes.documentsBundle.photo") },
	{ docType: "CITIZEN_CARD", label: () => t("admin.athletes.documentsBundle.athleteCc") },
	{ docType: "MEDICAL_CLEARANCE", label: () => t("admin.athletes.exameMedico") },
];

/** Beyond the table's columns: the rest of the record, none ticked by default. */
const EXTRA_EXPORT_COLUMNS = [
	{ key: "nif", label: t("admin.shared.fieldLabels.nif") },
	{ key: "idDocumentType", label: t("components.idDocument.exportType") },
	{ key: "cc", label: t("components.idDocument.numberLabel") },
	{ key: "ccValidity", label: t("components.idDocument.validityLabel") },
	{ key: "address", label: t("admin.shared.fieldLabels.address") },
	{ key: "zipCode", label: t("admin.shared.fieldLabels.zipCode") },
	{ key: "city", label: t("admin.shared.fieldLabels.city") },
	{ key: "height", label: t("admin.shared.fieldLabels.height") },
	{ key: "weight", label: t("admin.shared.fieldLabels.weight") },
	{ key: "futsalLevel", label: t("admin.athletes.exportColumns.futsalLevel") },
	{ key: "parentPhone", label: t("admin.athletes.exportColumns.parentPhone") },
	{ key: "parentNif", label: t("admin.athletes.exportColumns.parentNif") },
	{ key: "siblingNames", label: t("admin.athletes.exportColumns.siblingNames") },
	...EXPORTED_DOCUMENTS.map(({ docType, label }) => ({ key: docType, label: label() })),
];

export const athletesConfig: AdminListConfig<AthleteListItem, AthleteSortField> = {
	fetchFn: fetchAthletes,
	useSeasons: true,
	columns: ATHLETES_COLUMNS,
	exportColumns: [
		...ATHLETES_COLUMNS.map(({ key, label }) => ({ key, label })),
		...EXTRA_EXPORT_COLUMNS,
	],
	defaultSortField: "name",
	searchPlaceholder: t("admin.athletes.searchPlaceholder"),
	filters: [
		{
			key: "sport",
			label: t("admin.athletes.filterSport"),
			placeholder: t("admin.athletes.filterSportAll"),
			getOptions: (items) => {
				const sports = new Set<string>();
				for (const a of items as AthleteListItem[]) for (const s of a.activeSports) sports.add(s);
				return [...sports]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v }));
			},
		},
		{
			key: "gender",
			label: t("admin.athletes.filterGender"),
			placeholder: t("admin.athletes.filterGenderAll"),
			id: "filter-gender",
			options: [
				{ value: "M", label: t("data.genders.M") },
				{ value: "F", label: t("data.genders.F") },
			],
		},
		{
			key: "schoolYear",
			label: t("admin.athletes.filterSchoolYear"),
			placeholder: t("admin.athletes.filterSchoolYearAll"),
			options: SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label })),
		},
		{
			key: "caldinhas",
			label: t("admin.athletes.filterCaldinhas"),
			placeholder: t("admin.athletes.filterCaldinhasAll"),
			options: [
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			],
		},
		{
			key: "educator",
			label: t("admin.athletes.filterEducator"),
			placeholder: t("admin.athletes.filterEducatorAll"),
			options: [
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			],
		},
		{
			key: "cc",
			label: t("admin.athletes.filterCc"),
			placeholder: t("admin.athletes.filterCcAll"),
			id: "filter-cc",
			options: [{ value: CC_ALERT_FILTER, label: t("admin.athletes.filterCcAlert") }],
		},
	],
	matchesSearch: (a, q) => matchesWords(q, a.name, a.parentName, a.parentEmail),
	matchesFilter: (a, key, value) => {
		switch (key) {
			case "sport":
				return a.activeSports.includes(value);
			case "gender":
				return a.gender === value;
			case "schoolYear":
				return a.schoolYear === value;
			case "caldinhas":
				return value === "yes" ? a.isCaldinhasStudent : !a.isCaldinhasStudent;
			case "educator":
				return value === "yes" ? a.isEducatorChild === true : a.isEducatorChild !== true;
			case "cc":
				return value === CC_ALERT_FILTER ? !!a.ccStatus : true;
			default:
				return true;
		}
	},
	getSortValue: (a, field) => {
		switch (field) {
			case "name":
				return a.name;
			case "birthDate":
				return a.birthDate;
			case "gender":
				return a.gender;
			case "schoolYear":
				return a.schoolYear ?? "";
			case "phone":
				return a.phone ?? "";
			case "isCaldinhasStudent":
				return a.isCaldinhasStudent ? "1" : "0";
			case "parentName":
				return a.parentName;
			case "parentEmail":
				return a.parentEmail;
			case "enrollmentCount":
				return String(a.enrollmentCount).padStart(5, "0");
			case "activeSports":
				return a.activeSports.join(", ");
			case "siblingCount":
				return String(a.siblingCount).padStart(5, "0");
			case "totalMonthlyFee":
				return String(a.totalMonthlyFee ?? 0).padStart(10, "0");
		}
	},
	exportMapper: (a) => ({
		name: a.name,
		birthDate: formatDate(a.birthDate),
		gender: a.gender === "M" ? t("data.genders.M") : t("data.genders.F"),
		schoolYear: formatSchoolYear(a.schoolYear),
		phone: a.phone ?? "",
		isCaldinhasStudent: a.isCaldinhasStudent ? t("common.yes") : t("common.no"),
		parentName: a.parentName,
		parentEmail: a.parentEmail,
		activeSports: a.activeSports.join(", "),
		enrollmentCount: String(a.enrollmentCount),
		siblingCount: String(a.siblingCount),
		totalMonthlyFee: a.totalMonthlyFee != null ? money(a.totalMonthlyFee) : "",
		nif: a.nif ?? "",
		idDocumentType: a.cc ? idDocumentLabel(a.idDocumentType) : "",
		cc: a.cc ?? "",
		ccValidity: formatDate(a.ccValidity ?? null),
		address: a.address ?? "",
		zipCode: a.zipCode ?? "",
		city: a.city ?? "",
		height: a.height != null ? String(a.height) : "",
		weight: a.weight != null ? String(a.weight) : "",
		futsalLevel: a.futsalLevel ?? "",
		parentPhone: a.parentPhone ?? "",
		parentNif: a.parentNif ?? "",
		siblingNames: (a.siblingNames ?? []).join(", "),
		...Object.fromEntries(
			EXPORTED_DOCUMENTS.map(({ docType }) => [
				docType,
				yesNo((a.documentTypes ?? []).includes(docType)),
			]),
		),
	}),
};

/** The line under an athlete's photo: their sports, with the futsal level when they have one. */
export function athletePhotoSubtitle(a: AthleteListItem): string {
	return a.activeSports
		.map((sport) => (sport === "Futsal" && a.futsalLevel ? `${sport} · ${a.futsalLevel}` : sport))
		.join(", ");
}

export function renderAthleteCell(a: AthleteListItem, field: AthleteSortField) {
	switch (field) {
		case "name":
			return (
				<span className={`font-medium ${a.deletedAt ? "text-text-light" : "text-on-surface"}`}>
					{shortName(a.name)}
					{a.deletedAt && <ArchivedBadge className="ml-2" gender={a.gender} />}
				</span>
			);
		case "birthDate":
			return <span className="text-text-light">{formatDate(a.birthDate)}</span>;
		case "gender":
			return a.gender === "M" ? t("data.genders.M") : t("data.genders.F");
		case "schoolYear":
			return a.schoolYear ? (
				formatSchoolYear(a.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return a.phone ?? <span className="text-text-light">—</span>;
		case "isCaldinhasStudent":
			return a.isCaldinhasStudent ? t("common.yes") : t("common.no");
		case "parentName":
			return shortName(a.parentName);
		case "parentEmail":
			return <span className="block truncate text-text-light">{a.parentEmail}</span>;
		case "activeSports":
			return a.activeSports.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{a.activeSports.map((sport) => (
						<Badge key={sport}>{sport}</Badge>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
		case "enrollmentCount":
			return <span className="text-text-light">{a.enrollmentCount}</span>;
		case "siblingCount":
			return a.siblingCount > 0 ? (
				<Badge variant="amber">{a.siblingCount}</Badge>
			) : (
				<span className="text-text-light">—</span>
			);
		case "totalMonthlyFee":
			return a.totalMonthlyFee != null ? (
				<span className="font-medium text-on-surface">{money(a.totalMonthlyFee)}</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
