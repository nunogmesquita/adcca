import { useState } from "react";
import { useSearchParams } from "react-router";
import { fetchPlaybookSources, type PlaybookChapter } from "@/api/coachPlaybook";
import { Alert, Button, EmptyState, LoadingState, showSuccess } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { A4ExportDialog } from "../components/A4ExportDialog";
import { ImportFromTeamDialog } from "../components/ImportFromTeamDialog";
import { playbookChoices } from "../print/playbookChoices";
import { useReferencial } from "../referencial/useReferencial";
import { useTeamContext } from "../teams/TeamContext";
import { ChapterOrganiser } from "./components/ChapterOrganiser";
import { ChapterPanel } from "./components/ChapterPanel";
import { MovePickerDialog } from "./components/MovePickerDialog";
import { MoveRow } from "./components/MoveRow";
import { PlaybookIndex } from "./components/PlaybookIndex";
import { PlaybookStart } from "./components/PlaybookStart";
import { PresentationView } from "./components/PresentationView";
import { usePlaybook } from "./usePlaybook";

/** A futsal team's Caderno Tático: chapters with their princípios and moves, presented full screen. */
export function PlaybookPage() {
	const { teamId } = useTeamContext();
	const { playbook, loading, saving, error, save, saveChapters, importFrom } = usePlaybook(teamId);
	const [params, setParams] = useSearchParams();
	const [organising, setOrganising] = useState(false);
	const [picking, setPicking] = useState(false);
	const [presenting, setPresenting] = useState(false);
	const [printing, setPrinting] = useState(false);
	const [importing, setImporting] = useState(false);
	// Another coach's caderno or a past season's: read, printed and presented, never changed.
	const readOnly = useReadOnly();
	const referencial = useReferencial();

	if (loading) return <LoadingState />;
	if (!playbook) return <Alert>{error ?? t("coach.playbook.errorLoad")}</Alert>;

	const importDialog = importing && (
		<ImportFromTeamDialog
			loadSources={() => fetchPlaybookSources(teamId)}
			hint={t("coach.playbook.importHint")}
			replaces={playbook.exists ? t("coach.playbook.importReplaces") : undefined}
			onImport={async (source) => {
				const next = await importFrom(source.teamId);
				setImporting(false);
				setParams({}, { replace: true });
				showSuccess(
					next.droppedMoves
						? t("coach.playbook.importDropped", { team: source.teamName, count: next.droppedMoves })
						: t("coach.importTeam.done", { team: source.teamName }),
				);
			}}
			onClose={() => setImporting(false)}
		/>
	);

	if (!playbook.exists && readOnly) {
		return <EmptyState variant="section" message={t("coach.playbook.noneYet")} />;
	}

	if (!playbook.exists) {
		return (
			<div className="space-y-4">
				{error && <Alert>{error}</Alert>}
				<PlaybookStart
					busy={saving}
					onTemplate={() => void save(playbook.title, playbook.chapters)}
					onImport={() => setImporting(true)}
				/>
				{importDialog}
			</div>
		);
	}

	const chapters = playbook.chapters;
	const currentId = params.get("capitulo") ?? chapters[0]?.id ?? null;
	const currentIndex = Math.max(
		0,
		chapters.findIndex((c) => c.id === currentId),
	);
	const chapter = chapters[currentIndex];
	const moveCount = chapters.reduce((sum, c) => sum + c.moves.length, 0);

	const pick = (id: string) => setParams({ capitulo: id }, { replace: true });
	const replaceChapter = (next: PlaybookChapter) =>
		void saveChapters(chapters.map((c) => (c.id === next.id ? next : c)));
	const reorder = (index: number, by: number) => {
		if (!chapter) return;
		const moves = [...chapter.moves];
		const [moved] = moves.splice(index, 1);
		if (!moved) return;
		moves.splice(index + by, 0, moved);
		replaceChapter({ ...chapter, moves });
	};

	const present = () => {
		// Asked from the click itself, as browsers only allow full screen after a gesture.
		void document.documentElement.requestFullscreen?.().catch(() => {});
		setPresenting(true);
	};

	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h2 className="text-xl font-bold text-navy-ink">{playbook.title}</h2>
					<p className="mt-1 text-sm text-on-surface-variant">
						{t("coach.playbook.summary", { chapters: chapters.length, moves: moveCount })}
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					{!readOnly && (
						<Button variant="outline" onClick={() => setImporting(true)}>
							{t("coach.importTeam.open")}
						</Button>
					)}
					<Button variant="outline" onClick={() => setPrinting(true)}>
						{t("coach.playbook.print")}
					</Button>
					<Button onClick={present}>{t("coach.playbook.present")}</Button>
				</div>
			</div>

			{error && <Alert>{error}</Alert>}

			<div className="flex flex-wrap items-start gap-6">
				<div className="w-full md:w-72 md:shrink-0">
					{organising ? (
						<ChapterOrganiser
							chapters={chapters}
							disabled={saving}
							onChange={(next) => void saveChapters(next)}
							onDone={() => setOrganising(false)}
						/>
					) : (
						<PlaybookIndex chapters={chapters} current={chapter?.id ?? null} onPick={pick}>
							{!readOnly && (
								<Button onClick={() => setOrganising(true)} variant="link">
									{t("coach.playbook.organise")}
								</Button>
							)}
						</PlaybookIndex>
					)}
				</div>

				{chapter ? (
					<section className="min-w-0 flex-1 basis-96" aria-label={chapter.title}>
						<ChapterPanel
							key={chapter.id}
							chapter={chapter}
							number={currentIndex + 1}
							onSave={replaceChapter}
							disabled={saving}
						/>
						<div className="mt-6 flex flex-wrap items-center justify-between gap-2">
							<h3 className="text-lg font-semibold text-navy-ink">{t("coach.playbook.moves")}</h3>
							{!readOnly && (
								<div className="flex flex-wrap gap-2">
									<Button
										size="sm"
										variant="outline"
										onClick={() => setPicking(true)}
										disabled={saving}
									>
										{t("coach.playbook.addFromLibrary")}
									</Button>
									<CreateButton
										inSection
										label={t("coach.playbook.newMove")}
										to={`/treinador/biblioteca/jogadas/nova?equipa=${teamId}&capitulo=${chapter.id}`}
									/>
								</div>
							)}
						</div>
						{chapter.moves.length === 0 ? (
							<EmptyState
								variant="section"
								message={t("coach.playbook.movesEmpty")}
								className="mt-3"
							/>
						) : (
							<ol>
								{chapter.moves.map((move, index) => (
									<MoveRow
										key={move.id}
										move={move}
										number={`${currentIndex + 1}.${index + 1}`}
										to={
											readOnly
												? `/treinador/biblioteca/jogadas/${move.id}`
												: `/treinador/biblioteca/jogadas/${move.id}?equipa=${teamId}`
										}
										first={index === 0}
										last={index === chapter.moves.length - 1}
										onUp={() => reorder(index, -1)}
										onDown={() => reorder(index, 1)}
										onRemove={() =>
											replaceChapter({
												...chapter,
												moves: chapter.moves.filter((m) => m.id !== move.id),
											})
										}
										disabled={saving}
									/>
								))}
							</ol>
						)}
					</section>
				) : null}
			</div>

			{picking && chapter ? (
				<MovePickerDialog
					exclude={chapter.moves.map((m) => m.id)}
					onClose={() => setPicking(false)}
					onAdd={(moves) => {
						replaceChapter({ ...chapter, moves: [...chapter.moves, ...moves] });
						setPicking(false);
					}}
				/>
			) : null}

			{printing ? (
				<A4ExportDialog
					sheets={playbookChoices(playbook, referencial, params.get("capitulo"))}
					onClose={() => setPrinting(false)}
				/>
			) : null}

			{presenting ? (
				<PresentationView
					playbook={playbook}
					startChapter={params.get("capitulo") ? currentIndex : undefined}
					onExit={() => setPresenting(false)}
				/>
			) : null}
			{importDialog}
		</div>
	);
}
