import { describe, expect, it } from "vitest";
import type { ColumnDef } from "@/components/table/DataTable";
import { ACTIVITIES_COLUMNS } from "../activities/activities.config";
import { ATHLETES_COLUMNS } from "../athletes/athletes.config";
import { COACHES_COLUMNS } from "../coaches/coaches.config";
import { COLONIAS_ENROLLMENT_COLUMNS } from "../colonias/coloniasEnrollments.config";
import { ENROLLMENTS_COLUMNS } from "../enrollments/enrollments.config";
import { equipmentOrdersConfig } from "../equipment/equipmentOrders.config";
import { FERIAS_ENROLLMENT_COLUMNS } from "../ferias-desportivas/feriasEnrollments.config";
import { categoriesConfig } from "../financial/categories/categories.config";
import { buildEntriesConfig } from "../financial/entries/entries.config";
import { NEWS_COLUMNS } from "../news/news.config";
import { PARENTS_COLUMNS } from "../parents/parents.config";
import { usersConfig } from "../users/users.config";

/** The columns a phone card shows: there is no field picker there to bring others back. */
function phoneFields(columns: ColumnDef<string>[]): string[] {
	return columns
		.filter((c) => c.card !== "hidden" && c.defaultVisible !== false && c.priority !== "low")
		.map((c) => c.key);
}

describe("phone list fields", () => {
	it.each<[string, ColumnDef<string>[], string[]]>([
		["activities", ACTIVITIES_COLUMNS, ["sport", "level", "enrolledAthleteCount"]],
		["athletes", ATHLETES_COLUMNS, ["name", "activeSports", "totalMonthlyFee"]],
		["coaches", COACHES_COLUMNS, ["name", "sports", "functions"]],
		["parents", PARENTS_COLUMNS, ["name", "athleteNames", "totalMonthlyFee"]],
		["enrollments", ENROLLMENTS_COLUMNS, ["athleteName", "selections", "createdAt"]],
		["colónias", COLONIAS_ENROLLMENT_COLUMNS, ["childName", "parentName", "amount", "status"]],
		[
			"férias desportivas",
			FERIAS_ENROLLMENT_COLUMNS,
			["childName", "parentName", "totalAmount", "payment", "status"],
		],
		[
			"equipment orders",
			equipmentOrdersConfig.columns,
			["athleteName", "totalAmount", "status", "paymentStatus"],
		],
		[
			"financial entries",
			buildEntriesConfig([]).columns,
			["date", "category", "status", "description", "amount"],
		],
		["financial categories", categoriesConfig.columns, ["name", "type"]],
		["news", NEWS_COLUMNS, ["title", "publishedAt", "visible"]],
		["users", usersConfig.columns, ["email", "name", "status"]],
	])("%s", (_list, columns, expected) => {
		expect(phoneFields(columns)).toEqual(expected);
	});
});
