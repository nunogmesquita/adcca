import {
	type CoachResource,
	RESOURCE_CATEGORIES,
	type ResourceCategory,
} from "@/api/coachResources";
import { foldText } from "@/utils/foldText";

export type CategoryFilter = ResourceCategory | "ALL";

export interface ResourceGroup {
	category: ResourceCategory;
	items: CoachResource[];
}

/** What matches the search and the chosen category, by category and without the empty ones. */
export function groupResources(
	resources: readonly CoachResource[],
	query: string,
	filter: CategoryFilter,
): ResourceGroup[] {
	const needle = foldText(query.trim());
	const matching = resources.filter((resource) =>
		foldText(`${resource.title} ${resource.source ?? ""}`).includes(needle),
	);
	return RESOURCE_CATEGORIES.filter((category) => filter === "ALL" || filter === category)
		.map((category) => ({
			category,
			items: matching.filter((resource) => resource.category === category),
		}))
		.filter((group) => group.items.length > 0);
}
