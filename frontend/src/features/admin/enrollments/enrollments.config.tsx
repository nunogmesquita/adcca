import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { fetchAdminEnrollments } from "@/api/enrollments";
import { Badge, Tooltip } from "@/components/ui";
import { GENDER_OPTIONS, genderLabel, SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/dateUtils";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { optionsOf } from "@/utils/portugueseOrder";
import { formatSchoolYear } from "@/utils/schoolYear";
import { shortName } from "@/utils/shortName";
import type { AdminListConfig } from "../shared/useAdminList";
import { sentActivityName } from "./sentActivityName";

export type EnrollmentSortField =
	| "athleteName"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "nif"
	| "cc"
	| "address"
	| "zipCode"
	| "city"
	| "height"
	| "weight"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "selections"
	| "createdAt";

export const ENROLLMENTS_COLUMNS: AdminListConfig<
	EnrollmentSubmissionAdmin,
	EnrollmentSortField
>["columns"] = [
	{ key: "athleteName", label: t("admin.enrollments.config.colAthlete"), toggleable: false },
	{ key: "birthDate", priority: "low", label: t("admin.enrollments.config.colBirth") },
	{ key: "gender", label: t("admin.enrollments.config.colGender"), defaultVisible: false },
	{ key: "schoolYear", card: "hidden", label: t("admin.enrollments.config.colSchoolYear") },
	{ key: "phone", label: t("admin.enrollments.config.colPhone"), defaultVisible: false },
	{ key: "nif", label: t("admin.enrollments.config.colNif"), defaultVisible: false },
	{ key: "cc", label: t("admin.enrollments.config.colCc"), defaultVisible: false },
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
	{ key: "parentName", card: "hidden", label: t("admin.enrollments.config.colParent") },
	{ key: "parentEmail", priority: "low", label: t("admin.enrollments.config.colEmail") },
	{ key: "selections", card: "subtitle", label: t("admin.enrollments.config.colSelections") },
	{ key: "createdAt", card: "meta", label: t("admin.enrollments.config.colCreatedAt") },
];

/** What the club added itself is nothing a parent sent: it is on the athlete's page only. */
const fetchSent = async (season?: string) =>
	(await fetchAdminEnrollments(season)).filter((e) => !e.byClub);

export const enrollmentsConfig: AdminListConfig<EnrollmentSubmissionAdmin, EnrollmentSortField> = {
	fetchFn: fetchSent,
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
			getOptions: (enrollments) =>
				optionsOf(enrollments.flatMap((e) => e.sent.activities.map((s) => s.sport))),
		},
		{
			key: "gender",
			label: t("admin.enrollments.config.filterGender"),
			placeholder: t("admin.enrollments.config.filterGenderAll"),
			options: GENDER_OPTIONS,
		},
		{
			key: "schoolYear",
			label: t("admin.enrollments.config.filterSchoolYear"),
			placeholder: t("admin.enrollments.config.filterSchoolYearAll"),
			options: SCHOOL_YEAR_OPTIONS,
		},
	],
	matchesSearch: (e, q) => matchesWords(q, e.sent.athlete.name, e.sent.parent.name),
	matchesFilter: (e, key, value) => {
		switch (key) {
			case "sport":
				return e.sent.activities.some((s) => s.sport === value);
			case "gender":
				return e.sent.athlete.gender === value;
			case "schoolYear":
				return e.sent.athlete.schoolYear === value;
			default:
				return true;
		}
	},
	getSortValue: (e, field) => {
		switch (field) {
			case "athleteName":
				return e.sent.athlete.name;
			case "birthDate":
				return formatDate(e.sent.athlete.birthDate);
			case "gender":
				return e.sent.athlete.gender;
			case "schoolYear":
				return e.sent.athlete.schoolYear ?? "";
			case "phone":
				return e.sent.athlete.phone ?? "";
			case "nif":
				return e.sent.athlete.nif ?? "";
			case "cc":
				return e.sent.athlete.cc ?? "";
			case "address":
				return e.sent.athlete.address ?? "";
			case "zipCode":
				return e.sent.athlete.zipCode ?? "";
			case "city":
				return e.sent.athlete.city ?? "";
			case "height":
				return String(e.sent.athlete.height ?? "");
			case "weight":
				return String(e.sent.athlete.weight ?? "");
			case "isCaldinhasStudent":
				return e.sent.athlete.isCaldinhasStudent ? "1" : "0";
			case "parentName":
				return shortName(e.sent.parent.name);
			case "parentEmail":
				return e.sent.parent.email;
			case "selections":
				return e.sent.activities.map((s) => s.sport).join(", ");
			case "createdAt":
				return e.createdAt;
		}
	},
	exportMapper: (e) => ({
		athleteName: e.sent.athlete.name,
		birthDate: formatDate(e.sent.athlete.birthDate),
		gender: genderLabel(e.sent.athlete.gender),
		schoolYear: formatSchoolYear(e.sent.athlete.schoolYear),
		phone: e.sent.athlete.phone ?? "",
		nif: e.sent.athlete.nif ?? "",
		cc: e.sent.athlete.cc ?? "",
		address: e.sent.athlete.address ?? "",
		zipCode: e.sent.athlete.zipCode ?? "",
		city: e.sent.athlete.city ?? "",
		height: e.sent.athlete.height ? `${e.sent.athlete.height}` : "",
		weight: e.sent.athlete.weight ? `${e.sent.athlete.weight}` : "",
		isCaldinhasStudent: e.sent.athlete.isCaldinhasStudent ? t("common.yes") : t("common.no"),
		parentName: e.sent.parent.name,
		parentEmail: e.sent.parent.email,
		selections: e.sent.activities.map((s) => s.sport).join(", "),
		createdAt: formatDateTime(e.createdAt),
	}),
};

export function renderEnrollmentCell(e: EnrollmentSubmissionAdmin, field: EnrollmentSortField) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-on-surface">{shortName(e.sent.athlete.name)}</span>;
		case "birthDate":
			return <span className="text-text-light">{formatDate(e.sent.athlete.birthDate)}</span>;
		case "gender":
			return genderLabel(e.sent.athlete.gender);
		case "schoolYear":
			return e.sent.athlete.schoolYear ? (
				formatSchoolYear(e.sent.athlete.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return e.sent.athlete.phone ?? <span className="text-text-light">—</span>;
		case "nif":
			return e.sent.athlete.nif ?? <span className="text-text-light">—</span>;
		case "cc":
			return e.sent.athlete.cc ?? <span className="text-text-light">—</span>;
		case "address":
			return e.sent.athlete.address ?? <span className="text-text-light">—</span>;
		case "zipCode":
			return e.sent.athlete.zipCode ?? <span className="text-text-light">—</span>;
		case "city":
			return e.sent.athlete.city ?? <span className="text-text-light">—</span>;
		case "height":
			return e.sent.athlete.height ? (
				t("common.units.cm", { value: String(e.sent.athlete.height) })
			) : (
				<span className="text-text-light">—</span>
			);
		case "weight":
			return e.sent.athlete.weight ? (
				t("common.units.kg", { value: String(e.sent.athlete.weight) })
			) : (
				<span className="text-text-light">—</span>
			);
		case "isCaldinhasStudent":
			return e.sent.athlete.isCaldinhasStudent ? t("common.yes") : t("common.no");
		case "parentName":
			return e.sent.parent.name;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.sent.parent.email}>
					{e.sent.parent.email}
				</span>
			);
		case "selections":
			return (
				// Inline, so on a phone card the date can follow the chips on the same line.
				<span className="inline-flex flex-wrap gap-1 align-middle">
					{e.sent.activities.map((s) => (
						<Tooltip
							key={`${s.sport} ${s.level}`}
							text={sentActivityName(s)}
							className="max-w-full cursor-default"
						>
							<Badge className="max-w-full truncate align-bottom">{s.sport}</Badge>
						</Tooltip>
					))}
				</span>
			);
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
