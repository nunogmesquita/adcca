import { useMemo, useState } from "react";
import {
	deleteClub,
	fetchClubs,
	mergeClub,
	type OpponentClub,
	removeCrest,
	updateClub,
	uploadCrest,
} from "@/api/opponentClubs";
import { FileField } from "@/components/form/FileField";
import { SelectField } from "@/components/form/SelectField";
import { FilterBar } from "@/components/table/FilterBar";
import {
	Alert,
	Button,
	CreateButton,
	EmptyState,
	ImageLightbox,
	LoadingState,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { ListViewToggle } from "@/components/ui/ListViewToggle";
import { useAsync } from "@/hooks/useAsync";
import { useListView } from "@/hooks/useListView";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { normalizeName } from "@/utils/foldText";
import { duplicatePairs, matchClubs } from "../clubSearch";
import { createClubWithCrest } from "../createClubWithCrest";
import { ClubCrest } from "./ClubCrest";
import { ClubForm } from "./ClubForm";
import { ClubGrid } from "./ClubGrid";

/**
 * The opponent clubs registry, the same for admins and coaches: add a club, search, fix a name or
 * pavilion, set a crest, merge a club typed twice into the other, or delete a club nobody has played.
 */
interface ClubsManagerProps {
	/** Merging and deleting rewrite every team's games, so only admins get them. */
	readonly canMergeAndDelete?: boolean;
}

export function ClubsManager({ canMergeAndDelete = false }: ClubsManagerProps = {}) {
	const clubs = useAsync(fetchClubs, []);
	const [query, setQuery] = useState("");
	const [editing, setEditing] = useState<OpponentClub | null>(null);
	const [creating, setCreating] = useState(false);
	const [viewing, setViewing] = useState<OpponentClub | null>(null);
	const [view, setView] = useListView("clubs");
	const [merging, setMerging] = useState<{ club: OpponentClub; intoId: string } | null>(null);
	const [error, setError] = useState<string | null>(null);
	const all = clubs.data ?? [];
	const shown = useMemo(() => matchClubs(all, query, all.length), [all, query]);
	const duplicates = useMemo(() => duplicatePairs(all), [all]);

	const run = async (action: () => Promise<unknown>) => {
		setError(null);
		try {
			await action();
			clubs.reload();
			return true;
		} catch (err) {
			setError(errorMessage(err, t("coach.calendar.errorSave")));
			return false;
		}
	};

	if (clubs.status === "loading") return <LoadingState />;
	if (clubs.status === "error") return <Alert>{t("games.club.loadError")}</Alert>;

	return (
		<section className="space-y-4" aria-labelledby="clubs-title">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 id="clubs-title" className="text-lg font-semibold text-on-surface">
						{t("games.clubs.title")}
					</h2>
					<p className="text-sm text-text-light">{t("games.clubs.intro")}</p>
				</div>
				<CreateButton label={t("games.clubs.new")} onClick={() => setCreating(true)} />
			</div>
			{error && <Alert>{error}</Alert>}
			<FilterBar
				search={query}
				onSearchChange={setQuery}
				searchPlaceholder={t("games.clubs.search")}
				hasActiveFilters={query !== ""}
				onClearFilters={() => setQuery("")}
				resultCount={shown.length}
				trailing={<ListViewToggle name="clubs-view" value={view} onChange={setView} />}
			/>
			{duplicates.map(([kept, dup]) => (
				<div
					key={dup.id}
					className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-warning-text/30 bg-status-warning-bg p-3 text-sm text-status-warning-text"
				>
					<span>{t("games.clubs.duplicateHint", { a: kept.name, b: dup.name })}</span>
					{canMergeAndDelete && (
						<Button
							size="sm"
							variant="outline"
							onClick={() => setMerging({ club: dup, intoId: kept.id })}
						>
							{t("games.clubs.mergeInto")}
						</Button>
					)}
				</div>
			))}
			{all.length === 0 ? (
				<EmptyState message={t("games.clubs.empty")} />
			) : view === "photos" ? (
				<ClubGrid clubs={shown} onSelect={setEditing} emptyMessage={t("games.club.noMatch")} />
			) : (
				<ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
					{shown.map((club) => (
						<li key={club.id} className="flex min-h-16 items-center gap-3 px-3 py-2">
							{club.crestUrl ? (
								<button
									type="button"
									onClick={() => setViewing(club)}
									aria-label={t("games.clubs.viewCrest", { name: club.name })}
									className="shrink-0 cursor-zoom-in rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								>
									<ClubCrest
										name={club.name}
										initials={club.initials}
										crestUrl={club.crestUrl}
										size="md"
									/>
								</button>
							) : (
								<ClubCrest name={club.name} initials={club.initials} size="md" />
							)}
							<div className="min-w-0 flex-1">
								<p className="truncate font-semibold text-on-surface">{club.name}</p>
								{(club.pavilionName ?? !club.crestUrl) && (
									<p className="truncate text-xs text-text-light">
										{club.pavilionName ?? t("games.clubs.noCrest")}
									</p>
								)}
							</div>
							<Button
								size="sm"
								variant="outline"
								aria-label={t("games.clubs.edit", { name: club.name })}
								onClick={() => setEditing(club)}
							>
								{t("common.edit")}
							</Button>
						</li>
					))}
				</ul>
			)}

			<ImageLightbox
				open={viewing !== null}
				onClose={() => setViewing(null)}
				src={viewing?.crestUrl ?? ""}
				alt={viewing ? t("games.clubs.crestOf", { name: viewing.name }) : ""}
			/>

			{creating && (
				<Dialog
					open
					onClose={() => setCreating(false)}
					title={t("games.clubs.new")}
					maxWidth="max-w-md"
				>
					<ClubForm
						initial={{ name: query.trim(), pavilionName: null, pavilionMapsUrl: null }}
						submitLabel={t("games.club.save")}
						withCrest
						onSubmit={async (input, crest) => {
							const { crestError } = await createClubWithCrest(input, crest);
							setCreating(false);
							setError(crestError);
							clubs.reload();
						}}
						onCancel={() => setCreating(false)}
					/>
				</Dialog>
			)}

			{editing && (
				<ClubDialog
					club={editing}
					onClose={() => setEditing(null)}
					onSave={(input) => run(() => updateClub(editing.id, input))}
					onCrest={async (file) => {
						const saved = await uploadCrest(editing.id, file);
						setEditing(saved);
						clubs.reload();
					}}
					onRemoveCrest={async () => {
						const saved = await removeCrest(editing.id);
						setEditing(saved);
						clubs.reload();
					}}
					onMerge={() => {
						setMerging({ club: editing, intoId: "" });
						setEditing(null);
					}}
					onDelete={() => run(() => deleteClub(editing.id))}
					canMergeAndDelete={canMergeAndDelete}
				/>
			)}

			{merging && (
				<Dialog
					open
					onClose={() => setMerging(null)}
					title={t("games.clubs.mergeTitle", { name: merging.club.name })}
					maxWidth="max-w-md"
				>
					<div className="space-y-3">
						<SelectField
							label={t("games.clubs.mergeTarget")}
							value={merging.intoId}
							onChange={(intoId) => setMerging({ ...merging, intoId })}
							options={[
								{ value: "", label: "—" },
								...all
									.filter((c) => c.id !== merging.club.id)
									.sort((a, b) => normalizeName(a.name).localeCompare(normalizeName(b.name)))
									.map((c) => ({ value: c.id, label: c.name })),
							]}
						/>
						<p className="text-sm text-text-light">
							{t("games.clubs.mergeHelp", { name: merging.club.name })}
						</p>
						<DialogFooter>
							<Button variant="outline" onClick={() => setMerging(null)}>
								{t("common.cancel")}
							</Button>
							<Button
								disabled={merging.intoId === ""}
								onClick={async () => {
									if (await run(() => mergeClub(merging.club.id, merging.intoId))) setMerging(null);
								}}
							>
								{t("games.clubs.mergeConfirm")}
							</Button>
						</DialogFooter>
					</div>
				</Dialog>
			)}
		</section>
	);
}

interface ClubDialogProps {
	readonly club: OpponentClub;
	readonly onClose: () => void;
	readonly onSave: (input: Parameters<typeof updateClub>[1]) => Promise<boolean>;
	readonly onCrest: (file: File) => Promise<void>;
	readonly onRemoveCrest: () => Promise<void>;
	readonly onMerge: () => void;
	readonly onDelete: () => Promise<boolean>;
	readonly canMergeAndDelete: boolean;
}

/** One club: its details, its crest, and merging or deleting it. */
function ClubDialog({
	club,
	onClose,
	onSave,
	onCrest,
	onRemoveCrest,
	onMerge,
	onDelete,
	canMergeAndDelete,
}: ClubDialogProps) {
	const [busy, setBusy] = useState(false);
	const [crestError, setCrestError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);

	const crest = async (action: () => Promise<void>) => {
		setBusy(true);
		setCrestError(null);
		try {
			await action();
		} catch (err) {
			setCrestError(errorMessage(err, t("coach.calendar.errorSave")));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("games.clubs.editTitle")}>
			<div className="space-y-4">
				<FileField
					label={t("games.club.crest")}
					kind="image"
					current={club.crestUrl ? { name: club.name, url: club.crestUrl } : null}
					onPick={(file) => void crest(() => onCrest(file))}
					onRemove={club.crestUrl ? () => void crest(onRemoveCrest) : undefined}
					busy={busy}
					error={crestError}
					previewAlt={t("games.club.crest")}
				/>
				<ClubForm
					initial={{
						name: club.name,
						pavilionName: club.pavilionName,
						pavilionMapsUrl: club.pavilionMapsUrl,
					}}
					submitLabel={t("common.save")}
					onSubmit={async (input) => {
						if (await onSave(input)) onClose();
					}}
					onCancel={onClose}
				/>
				{club.updatedByName && (
					<p className="text-xs text-text-light">
						{t("games.editedBy", { name: club.updatedByName })}
					</p>
				)}
				{canMergeAndDelete && (
					<div className="flex flex-wrap gap-2 border-t border-border pt-3">
						<Button variant="outline" onClick={onMerge}>
							{t("games.clubs.merge")}
						</Button>
						<Button variant="danger" onClick={() => setConfirmingDelete(true)}>
							{t("games.clubs.delete")}
						</Button>
					</div>
				)}
			</div>
			<ConfirmDialog
				open={confirmingDelete}
				title={t("games.clubs.deleteTitle", { name: club.name })}
				message={
					club.games > 0
						? t("games.clubs.deleteBlocked", { count: club.games })
						: t("games.clubs.deleteMessage")
				}
				confirmLabel={club.games > 0 ? t("games.clubs.merge") : t("games.clubs.delete")}
				onConfirm={async () => {
					if (club.games > 0) {
						setConfirmingDelete(false);
						onMerge();
						return;
					}
					if (await onDelete()) onClose();
				}}
				onCancel={() => setConfirmingDelete(false)}
			/>
		</Dialog>
	);
}
