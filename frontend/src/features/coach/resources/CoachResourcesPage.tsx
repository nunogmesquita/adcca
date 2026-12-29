import { useCallback, useEffect, useMemo, useState } from "react";
import {
	type CoachResource,
	createResource,
	deleteResource,
	fetchResources,
	RESOURCE_CATEGORIES,
	type ResourceInput,
	updateResource,
} from "@/api/coachResources";
import { SearchField } from "@/components/form/SearchField";
import {
	Alert,
	ChipGroup,
	ConfirmDialog,
	CreateButton,
	EmptyState,
	LoadingState,
	PageHeader,
	Panel,
} from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { ResourceDialog } from "./ResourceDialog";
import { ResourceRow } from "./ResourceRow";
import { type CategoryFilter, groupResources } from "./resourceGroups";

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
	{ value: "ALL", label: t("coach.resources.all") },
	...RESOURCE_CATEGORIES.map((value) => ({
		value,
		label: t(`coach.resources.category.${value}`),
	})),
];

/** Documentação: the manuals, studies and videos all coaches share to prepare the season. */
export function CoachResourcesPage() {
	const [resources, setResources] = useState<CoachResource[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const [category, setCategory] = useState<CategoryFilter>("ALL");
	const [adding, setAdding] = useState(false);
	const [editing, setEditing] = useState<CoachResource | null>(null);
	const [removing, setRemoving] = useState<CoachResource | null>(null);
	const [deleting, setDeleting] = useState(false);

	const load = useCallback(async () => {
		try {
			setResources(await fetchResources());
			setError(null);
		} catch (err) {
			setError(errorMessage(err, t("coach.resources.errorLoad")));
		} finally {
			setLoading(false);
		}
	}, []);

	// Back from reading a PDF, the signed links may have expired.
	useEffect(() => {
		void load();
		const refresh = () => void load();
		window.addEventListener("focus", refresh);
		return () => window.removeEventListener("focus", refresh);
	}, [load]);

	const groups = useMemo(
		() => groupResources(resources, query, category),
		[resources, query, category],
	);

	const add = async (input: ResourceInput, file: File | null) => {
		await createResource(input, file);
		setAdding(false);
		await load();
	};

	const edit = async (input: ResourceInput, file: File | null) => {
		if (!editing) return;
		await updateResource(editing.id, input, file);
		setEditing(null);
		await load();
	};

	const remove = async () => {
		if (!removing) return;
		setDeleting(true);
		try {
			await deleteResource(removing.id);
			await load();
		} catch (err) {
			setError(errorMessage(err, t("coach.resources.delete.error")));
		} finally {
			setDeleting(false);
			setRemoving(null);
		}
	};

	const filtered = Boolean(query.trim()) || category !== "ALL";

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("coach.resources.title")}
				subtitle={t("coach.resources.hint")}
				create={<CreateButton label={t("coach.resources.add")} onClick={() => setAdding(true)} />}
			/>

			<SearchField
				label={t("coach.resources.search")}
				showLabel
				value={query}
				placeholder={t("coach.resources.searchPlaceholder")}
				onChange={setQuery}
			/>
			<ChipGroup
				legend={t("coach.resources.categoryLegend")}
				hideLegend
				name="resource-category"
				options={CATEGORY_OPTIONS}
				value={category}
				onChange={setCategory}
			/>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}
			{!loading && groups.length === 0 && !error && (
				<EmptyState
					message={filtered ? t("coach.resources.emptyFiltered") : t("coach.resources.empty")}
				/>
			)}
			{groups.map((group) => (
				<Panel key={group.category} title={t(`coach.resources.category.${group.category}`)}>
					<ul className="divide-y divide-border">
						{group.items.map((resource) => (
							<ResourceRow
								key={resource.id}
								resource={resource}
								onEdit={setEditing}
								onDelete={setRemoving}
							/>
						))}
					</ul>
				</Panel>
			))}

			{adding && <ResourceDialog onClose={() => setAdding(false)} onSave={add} />}
			{editing && (
				<ResourceDialog resource={editing} onClose={() => setEditing(null)} onSave={edit} />
			)}
			<ConfirmDialog
				open={removing !== null}
				title={t("coach.resources.delete.title")}
				message={t("coach.resources.delete.body", { title: removing?.title ?? "" })}
				loading={deleting}
				onConfirm={() => void remove()}
				onCancel={() => setRemoving(null)}
			/>
		</div>
	);
}
