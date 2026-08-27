import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { fetchAdminEnrollments } from "@/api/enrollments";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, formatDateTime, formatSchoolYear } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type EnrollmentSortField =
	| "athleteName"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "nif"
	| "cc"
	| "niss"
	| "healthNumber"
	| "address"
	| "zipCode"
	| "city"
	| "height"
	| "weight"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "selections"
	| "hasSibling"
	| "isCoachChild"
	| "createdAt";

export const ENROLLMENTS_COLUMNS: AdminListConfig<
	EnrollmentSubmissionAdmin,
	EnrollmentSortField
>["columns"] = [
	{ key: "athleteName", label: t("admin.enrollments.config.colAthlete"), toggleable: false },
	{ key: "birthDate", label: t("admin.enrollments.config.colBirth") },
	{ key: "gender", label: t("admin.enrollments.config.colGender"), defaultVisible: false },
	{ key: "schoolYear", label: t("admin.enrollments.config.colSchoolYear") },
	{ key: "phone", label: t("admin.enrollments.config.colPhone"), defaultVisible: false },
	{ key: "nif", label: t("admin.enrollments.config.colNif"), defaultVisible: false },
	{ key: "cc", label: t("admin.enrollments.config.colCc"), defaultVisible: false },
	{ key: "niss", label: t("admin.enrollments.config.colNiss"), defaultVisible: false },
	{ key: "healthNumber", label: t("admin.enrollments.config.colUtente"), defaultVisible: false },
	{ key: "address", label: t("admin.enrollments.config.colAddress"), defaultVisible: false },
	{ key: "zipCode", label: t("admin.enrollments.config.colZipCode"), defaultVisible: false },
	{ key: "city", label: t("admin.enrollments.config.colCity"), defaultVisible: false },
	{ key: "height", label: t("admin.enrollments.config.colHeight"), defaultVisible: false },
	{ key: "weight", label: t("admin.enrollments.config.colWeight"), defaultVisible: false },
	{
		key: "isCaldinhasStudent",
		label: t("admin.enrollments.config.colCaldinhas"),
		defaultVisible: false,
	},
	{ key: "parentName", label: t("admin.enrollments.config.colParent") },
	{ key: "parentEmail", label: t("admin.enrollments.config.colEmail") },
	{ key: "selections", label: t("admin.enrollments.config.colSelections") },
	{ key: "hasSibling", label: t("admin.enrollments.config.colSibling"), defaultVisible: false },
	{
		key: "isCoachChild",
		label: t("admin.enrollments.config.colCoachChild"),
		defaultVisible: false,
	},
	{ key: "createdAt", label: t("admin.enrollments.config.colCreatedAt") },
];

export const enrollmentsConfig: AdminListConfig<EnrollmentSubmissionAdmin, EnrollmentSortField> = {
	fetchFn: fetchAdminEnrollments,
	columns: ENROLLMENTS_COLUMNS,
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: t("admin.enrollments.config.searchPlaceholder"),
	useSeasons: true,
	filters: [
		{
			key: "sport",
			label: t("admin.enrollments.config.filterSport"),
			placeholder: t("admin.enrollments.config.filterSportAll"),
			getOptions: (items) => {
				const sports = new Set<string>();
				for (const e of items as EnrollmentSubmissionAdmin[])
					for (const s of e.selections) sports.add(s.sport);
				return [...sports]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v }));
			},
		},
		{
			key: "gender",
			label: t("admin.enrollments.config.filterGender"),
			placeholder: t("admin.enrollments.config.filterGenderAll"),
			options: [
				{ value: "M", label: t("data.genders.M") },
				{ value: "F", label: t("data.genders.F") },
			],
		},
		{
			key: "schoolYear",
			label: t("admin.enrollments.config.filterSchoolYear"),
			placeholder: t("admin.enrollments.config.filterSchoolYearAll"),
			getOptions: (items) => {
				const years = new Set<string>();
				for (const e of items as EnrollmentSubmissionAdmin[])
					if (e.athlete.schoolYear) years.add(e.athlete.schoolYear);
				return [...years]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((sy) => ({ value: sy, label: formatSchoolYear(sy) }));
			},
		},
		{
			key: "sibling",
			label: t("admin.enrollments.config.filterSibling"),
			placeholder: t("admin.enrollments.config.filterSiblingAll"),
			options: [
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			],
		},
		{
			key: "coachChild",
			label: t("admin.enrollments.config.filterCoachChild"),
			placeholder: t("admin.enrollments.config.filterCoachChildAll"),
			options: [
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			],
		},
	],
	matchesSearch: (e, q) =>
		e.athlete.name.toLowerCase().includes(q) || e.parentName.toLowerCase().includes(q),
	matchesFilter: (e, key, value) => {
		switch (key) {
			case "sport":
				return e.selections.some((s) => s.sport === value);
			case "gender":
				return e.athlete.gender === value;
			case "schoolYear":
				return e.athlete.schoolYear === value;
			case "sibling":
				return value === "yes" ? e.hasSibling : !e.hasSibling;
			case "coachChild":
				return value === "yes" ? e.isCoachChild : !e.isCoachChild;
			default:
				return true;
		}
	},
	getSortValue: (e, field) => {
		switch (field) {
			case "athleteName":
				return e.athlete.name;
			case "birthDate":
				return formatDate(e.athlete.birthDate);
			case "gender":
				return e.athlete.gender;
			case "schoolYear":
				return e.athlete.schoolYear ?? "";
			case "phone":
				return e.athlete.phone ?? "";
			case "nif":
				return e.athlete.nif ?? "";
			case "cc":
				return e.athlete.cc ?? "";
			case "niss":
				return e.athlete.niss ?? "";
			case "healthNumber":
				return e.athlete.healthNumber ?? "";
			case "address":
				return e.athlete.address ?? "";
			case "zipCode":
				return e.athlete.zipCode ?? "";
			case "city":
				return e.athlete.city ?? "";
			case "height":
				return String(e.athlete.height ?? "");
			case "weight":
				return String(e.athlete.weight ?? "");
			case "isCaldinhasStudent":
				return e.athlete.isCaldinhasStudent ? "1" : "0";
			case "parentName":
				return e.parentName;
			case "parentEmail":
				return e.parentEmail;
			case "selections":
				return e.selections.map((s) => s.sport).join(", ");
			case "hasSibling":
				return e.hasSibling ? "1" : "0";
			case "isCoachChild":
				return e.isCoachChild ? "1" : "0";
			case "createdAt":
				return e.createdAt;
		}
	},
	exportMapper: (e) => ({
		athleteName: e.athlete.name,
		birthDate: formatDate(e.athlete.birthDate),
		gender: e.athlete.gender === "M" ? t("data.genders.M") : t("data.genders.F"),
		schoolYear: formatSchoolYear(e.athlete.schoolYear),
		phone: e.athlete.phone ?? "",
		nif: e.athlete.nif ?? "",
		cc: e.athlete.cc ?? "",
		niss: e.athlete.niss ?? "",
		healthNumber: e.athlete.healthNumber ?? "",
		address: e.athlete.address ?? "",
		zipCode: e.athlete.zipCode ?? "",
		city: e.athlete.city ?? "",
		height: e.athlete.height ? `${e.athlete.height}` : "",
		weight: e.athlete.weight ? `${e.athlete.weight}` : "",
		isCaldinhasStudent: e.athlete.isCaldinhasStudent ? t("common.yes") : t("common.no"),
		parentName: e.parentName,
		parentEmail: e.parentEmail,
		selections: e.selections.map((s) => s.sport).join(", "),
		hasSibling: e.hasSibling ? t("common.yes") : t("common.no"),
		isCoachChild: e.isCoachChild ? t("common.yes") : t("common.no"),
		createdAt: formatDateTime(e.createdAt),
	}),
};

export function renderEnrollmentCell(e: EnrollmentSubmissionAdmin, field: EnrollmentSortField) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-on-surface">{e.athlete.name}</span>;
		case "birthDate":
			return <span className="text-text-light">{formatDate(e.athlete.birthDate)}</span>;
		case "gender":
			return e.athlete.gender === "M" ? t("data.genders.M") : t("data.genders.F");
		case "schoolYear":
			return e.athlete.schoolYear ? (
				formatSchoolYear(e.athlete.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return e.athlete.phone ?? <span className="text-text-light">—</span>;
		case "nif":
			return e.athlete.nif ?? <span className="text-text-light">—</span>;
		case "cc":
			return e.athlete.cc ?? <span className="text-text-light">—</span>;
		case "niss":
			return e.athlete.niss ?? <span className="text-text-light">—</span>;
		case "healthNumber":
			return e.athlete.healthNumber ?? <span className="text-text-light">—</span>;
		case "address":
			return e.athlete.address ?? <span className="text-text-light">—</span>;
		case "zipCode":
			return e.athlete.zipCode ?? <span className="text-text-light">—</span>;
		case "city":
			return e.athlete.city ?? <span className="text-text-light">—</span>;
		case "height":
			return e.athlete.height ? (
				t("common.units.cm", { value: String(e.athlete.height) })
			) : (
				<span className="text-text-light">—</span>
			);
		case "weight":
			return e.athlete.weight ? (
				t("common.units.kg", { value: String(e.athlete.weight) })
			) : (
				<span className="text-text-light">—</span>
			);
		case "isCaldinhasStudent":
			return e.athlete.isCaldinhasStudent ? t("common.yes") : t("common.no");
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "selections":
			return (
				<div className="flex flex-wrap gap-1">
					{e.selections.map((s) => (
						<span key={s.enrollmentId} className="group relative cursor-default">
							<Badge>{s.sport}</Badge>
							<span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs font-normal text-white opacity-0 transition-opacity group-hover:opacity-100">
								{s.sport} · {s.level}
							</span>
						</span>
					))}
				</div>
			);
		case "hasSibling":
			return e.hasSibling ? t("common.yes") : t("common.no");
		case "isCoachChild":
			return e.isCoachChild ? t("common.yes") : t("common.no");
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
