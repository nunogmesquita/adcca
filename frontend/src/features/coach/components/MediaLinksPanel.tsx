import { useState } from "react";
import type { MediaLink, MediaLinkInput } from "@/api/coachGameExtras";
import { Field } from "@/components/form/Field";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { formatVideoTime, parseVideoTime } from "../live/seasonStats";

interface MediaLinksPanelProps {
	readonly links: readonly MediaLink[];
	/** Games also record the second of the video at which the match kicks off. */
	readonly isGame: boolean;
	readonly onAdd: (input: MediaLinkInput) => Promise<void>;
	readonly onRemove: (id: string) => Promise<void>;
}

/** Links to recordings kept elsewhere (Google Drive): several allowed, opened in a new tab. */
export function MediaLinksPanel({ links, isGame, onAdd, onRemove }: MediaLinksPanelProps) {
	const [url, setUrl] = useState("");
	const [label, setLabel] = useState("");
	const [offset, setOffset] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const offsetSeconds = parseVideoTime(offset);
	const invalid =
		!/^https:\/\/\S+$/.test(url.trim()) || (offset.trim() !== "" && offsetSeconds === null);

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.media.error"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section aria-label={t("coach.media.title")} className="space-y-3">
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.media.title")}</h3>
			{error && <Alert>{error}</Alert>}
			{links.length === 0 && <EmptyState variant="section" message={t("coach.media.empty")} />}
			<ul className="divide-y divide-border rounded-lg border border-border empty:hidden">
				{links.map((link) => (
					<li key={link.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
						<span className="min-w-0">
							<a
								href={link.url}
								target="_blank"
								rel="noopener noreferrer"
								className="block truncate font-medium text-primary hover:underline"
							>
								{link.label || link.url}
							</a>
							{link.kickoffOffsetSeconds != null && (
								<span className="text-xs text-text-light">
									{t("coach.media.kickoffAt", { time: formatVideoTime(link.kickoffOffsetSeconds) })}
								</span>
							)}
						</span>
						<button
							type="button"
							disabled={busy}
							onClick={() => run(() => onRemove(link.id))}
							aria-label={t("coach.media.remove", { name: link.label || link.url })}
							className="min-h-11 shrink-0 cursor-pointer px-2 text-sm font-medium text-primary hover:underline disabled:opacity-50"
						>
							{t("coach.media.removeShort")}
						</button>
					</li>
				))}
			</ul>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (invalid) return;
					void run(async () => {
						await onAdd({
							url: url.trim(),
							label: label.trim() || null,
							kickoffOffsetSeconds: isGame ? offsetSeconds : null,
						});
						setUrl("");
						setLabel("");
						setOffset("");
					});
				}}
				className="space-y-3"
			>
				<Field
					label={t("coach.media.url")}
					value={url}
					onChange={setUrl}
					placeholder="https://drive.google.com/..."
					maxLength={500}
				/>
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<Field label={t("coach.media.label")} value={label} onChange={setLabel} maxLength={120} />
					{isGame && (
						<Field
							label={t("coach.media.kickoffOffset")}
							value={offset}
							onChange={setOffset}
							placeholder="1:35"
							hint={t("coach.media.kickoffHint")}
						/>
					)}
				</div>
				<Button type="submit" variant="outline" disabled={busy || invalid}>
					{t("coach.media.add")}
				</Button>
			</form>
		</section>
	);
}
