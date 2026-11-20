import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteDetail, AthleteListItem, AthleteSibling } from "@/api/athletes";
import { fetchAthletes, linkSibling, unlinkSibling } from "@/api/athletes";
import { Avatar, ConfirmDialog, EmptyState, ICONS, Icon } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { formatSchoolYear } from "@/utils/schoolYear";

interface SiblingsSectionProps {
	athlete: AthleteDetail;
	athleteId: string;
	onUpdate: (updated: AthleteDetail) => void;
	onError: (msg: string) => void;
}

export function SiblingsSection({
	athlete,
	athleteId,
	onUpdate,
	onError,
}: Readonly<SiblingsSectionProps>) {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const [showLinkSibling, setShowLinkSibling] = useState(false);
	const [siblingSearch, setSiblingSearch] = useState("");
	const [allAthletes, setAllAthletes] = useState<AthleteListItem[]>([]);
	const [linkingId, setLinkingId] = useState<string | null>(null);
	const siblingSearchRef = useRef<HTMLInputElement>(null);
	const [siblingConfirm, setSiblingConfirm] = useState<{
		action: "link" | "unlink";
		siblingId: string;
		siblingName: string;
	} | null>(null);

	async function confirmSiblingAction() {
		if (!siblingConfirm) return;
		const { action, siblingId } = siblingConfirm;
		setLinkingId(siblingId);
		setSiblingConfirm(null);
		try {
			const updated =
				action === "link"
					? await linkSibling(athleteId, siblingId)
					: await unlinkSibling(athleteId, siblingId);
			onUpdate(updated);
			if (action === "link") {
				setShowLinkSibling(false);
				setSiblingSearch("");
			}
		} catch (err) {
			onError(err instanceof Error ? err.message : t("admin.athletes.siblings.errorUpdate"));
		} finally {
			setLinkingId(null);
		}
	}

	const isLink = siblingConfirm?.action === "link";

	return (
		<div className="space-y-3">
			{(athlete.siblings ?? []).length === 0 ? (
				<EmptyState variant="section" message={t("admin.athletes.siblings.noSiblings")} />
			) : (
				<div className="flex flex-wrap gap-3">
					{athlete.siblings.map((sibling) => (
						<SiblingCard
							key={sibling.id}
							sibling={sibling}
							linkingId={linkingId}
							onNavigate={() => navigate(`${panelBase}/atletas/${sibling.id}`)}
							onUnlink={() =>
								setSiblingConfirm({
									action: "unlink",
									siblingId: sibling.id,
									siblingName: sibling.name,
								})
							}
						/>
					))}
				</div>
			)}

			<button
				type="button"
				onClick={() => {
					if (!showLinkSibling) {
						fetchAthletes().then(setAllAthletes).catch(reportRequestFailure);
					}
					setShowLinkSibling((v) => !v);
					setSiblingSearch("");
					setTimeout(() => siblingSearchRef.current?.focus(), 50);
				}}
				className="text-sm text-primary hover:underline cursor-pointer"
			>
				{showLinkSibling
					? t("admin.athletes.siblings.cancelLink")
					: t("admin.athletes.siblings.linkSibling")}
			</button>

			{showLinkSibling && (
				<div className="mt-2 rounded-lg border border-border p-3">
					<input
						ref={siblingSearchRef}
						type="text"
						placeholder={t("admin.athletes.siblings.searchPlaceholder")}
						value={siblingSearch}
						onChange={(e) => setSiblingSearch(e.target.value)}
						className="w-full rounded border border-border px-3 py-1.5 text-sm focus:border-on-surface focus:outline-none"
					/>
					<div className="mt-2 max-h-48 overflow-y-auto space-y-1">
						{allAthletes
							.filter(
								(a) =>
									a.id !== athleteId &&
									!athlete.siblings.some((s) => s.id === a.id) &&
									a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
							)
							.slice(0, 10)
							.map((a) => (
								<button
									key={a.id}
									type="button"
									onClick={() =>
										setSiblingConfirm({ action: "link", siblingId: a.id, siblingName: a.name })
									}
									disabled={linkingId === a.id}
									className="w-full text-start rounded px-3 py-2 text-sm hover:bg-bg-light disabled:opacity-50 cursor-pointer"
								>
									<span className="font-medium">{a.name}</span>
									<span className="ml-2 text-xs text-text-light">
										{formatDate(a.birthDate)} · {a.parentName}
									</span>
								</button>
							))}
						{siblingSearch.length > 0 &&
							allAthletes.filter(
								(a) =>
									a.id !== athleteId &&
									!athlete.siblings.some((s) => s.id === a.id) &&
									a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
							).length === 0 && (
								<p className="text-xs text-text-light px-3 py-2">
									{t("admin.athletes.siblings.noResults")}
								</p>
							)}
					</div>
				</div>
			)}

			<ConfirmDialog
				open={siblingConfirm !== null}
				title={
					isLink ? t("admin.athletes.siblings.linkTitle") : t("admin.athletes.siblings.unlinkTitle")
				}
				message={
					isLink
						? t("admin.athletes.siblings.linkMessage", {
								siblingName: siblingConfirm?.siblingName ?? "",
								athleteName: athlete.name,
							})
						: t("admin.athletes.siblings.unlinkMessage", {
								siblingName: siblingConfirm?.siblingName ?? "",
							})
				}
				confirmLabel={
					isLink ? t("admin.athletes.siblings.linkBtn") : t("admin.athletes.siblings.unlinkBtn")
				}
				variant={isLink ? "primary" : "danger"}
				onConfirm={confirmSiblingAction}
				onCancel={() => setSiblingConfirm(null)}
			/>
		</div>
	);
}

function SiblingCard({
	sibling,
	linkingId,
	onNavigate,
	onUnlink,
}: Readonly<{
	sibling: AthleteSibling;
	linkingId: string | null;
	onNavigate: () => void;
	onUnlink: () => void;
}>) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border p-3">
			<button
				type="button"
				onClick={onNavigate}
				className="flex items-center gap-3 hover:opacity-75 transition cursor-pointer"
			>
				<Avatar
					initial={initials(sibling.name)}
					photoUrl={sibling.photoUrl ?? null}
					alt=""
					size="sm"
				/>
				<div className="text-start">
					<p className="text-sm font-medium text-on-surface">{sibling.name}</p>
					<p className="text-xs text-text-light">
						{sibling.gender === "M" ? "M" : "F"} · {formatDate(sibling.birthDate)}
						{sibling.schoolYear && ` · ${formatSchoolYear(sibling.schoolYear)}`}
					</p>
				</div>
			</button>
			<button
				type="button"
				onClick={onUnlink}
				disabled={linkingId === sibling.id}
				className="ml-auto inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-text-light hover:bg-surface-dim hover:text-status-danger-text pointer-coarse:h-11 pointer-coarse:w-11 disabled:opacity-50"
				aria-label={t("admin.athletes.siblings.unlinkTitle")}
			>
				<Icon name={ICONS.remove} size={18} />
			</button>
		</div>
	);
}
