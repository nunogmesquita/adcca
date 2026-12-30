import { useState } from "react";
import { useNavigate } from "react-router";
import {
	type AthleteDetail,
	type AthleteSibling,
	linkSibling,
	unlinkSibling,
} from "@/api/athletes";
import { AthleteTypeahead } from "@/components/form";
import { Alert, Avatar, Button, ConfirmDialog, EmptyState, ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { formatSchoolYear } from "@/utils/schoolYear";

interface SiblingsSectionProps {
	athlete: AthleteDetail;
	onUpdate: (updated: AthleteDetail) => void;
}

/** An athlete's brothers and sisters: links one already on file, or removes a link. */
export function SiblingsSection({ athlete, onUpdate }: Readonly<SiblingsSectionProps>) {
	const [adding, setAdding] = useState(false);
	const [asking, setAsking] = useState<{
		action: "link" | "unlink";
		sibling: { id: string; name: string };
	} | null>(null);
	const change = useAction(t("admin.athletes.siblings.errorUpdate"));

	async function confirm() {
		if (!asking) return;
		const send = asking.action === "link" ? linkSibling : unlinkSibling;
		if (await change.run(async () => onUpdate(await send(athlete.id, asking.sibling.id)))) {
			setAdding(false);
		}
		setAsking(null);
	}

	const isLink = asking?.action === "link";
	const siblingName = asking?.sibling.name ?? "";

	return (
		<div className="space-y-3">
			{change.error && <Alert>{change.error}</Alert>}
			{athlete.siblings.length === 0 ? (
				<EmptyState variant="section" message={t("admin.athletes.siblings.noSiblings")} />
			) : (
				<div className="flex flex-wrap gap-3">
					{athlete.siblings.map((sibling) => (
						<SiblingCard
							key={sibling.id}
							sibling={sibling}
							onUnlink={() => setAsking({ action: "unlink", sibling })}
						/>
					))}
				</div>
			)}

			<Button variant="link" onClick={() => setAdding(!adding)}>
				{adding
					? t("admin.athletes.siblings.cancelLink")
					: t("admin.athletes.siblings.linkSibling")}
			</Button>
			{adding && (
				<AthleteTypeahead
					autoFocus
					excludeIds={[athlete.id, ...athlete.siblings.map(({ id }) => id)]}
					onSelect={(sibling) => setAsking({ action: "link", sibling })}
				/>
			)}

			<ConfirmDialog
				open={asking !== null}
				title={
					isLink ? t("admin.athletes.siblings.linkTitle") : t("admin.athletes.siblings.unlinkTitle")
				}
				message={
					isLink
						? t("admin.athletes.siblings.linkMessage", { siblingName, athleteName: athlete.name })
						: t("admin.athletes.siblings.unlinkMessage", { siblingName })
				}
				confirmLabel={
					isLink ? t("admin.athletes.siblings.linkBtn") : t("admin.athletes.siblings.unlinkBtn")
				}
				variant={isLink ? "primary" : "danger"}
				loading={change.busy}
				onConfirm={confirm}
				onCancel={() => setAsking(null)}
			/>
		</div>
	);
}

function SiblingCard({
	sibling,
	onUnlink,
}: Readonly<{ sibling: AthleteSibling; onUnlink: () => void }>) {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border p-3">
			<button
				type="button"
				onClick={() => navigate(`${panelBase}/atletas/${sibling.id}`)}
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
			<IconButton
				icon={ICONS.remove}
				label={t("admin.athletes.siblings.unlinkTitle")}
				tone="danger"
				className="ml-auto"
				onClick={onUnlink}
			/>
		</div>
	);
}
