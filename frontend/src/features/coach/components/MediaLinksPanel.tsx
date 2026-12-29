import { useState } from "react";
import type { MediaLink, MediaLinkInput } from "@/api/coachGameExtras";
import { Field } from "@/components/form/Field";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { formatVideoTime } from "../live/seasonStats";

interface MediaLinksPanelProps {
	readonly links: readonly MediaLink[];
	readonly onAdd: (input: MediaLinkInput) => Promise<void>;
	readonly onRemove: (id: string) => Promise<void>;
}

/** Links to recordings kept elsewhere (YouTube, Google Drive): just the link, several allowed, opened in a new tab. */
export function MediaLinksPanel({ links, onAdd, onRemove }: MediaLinksPanelProps) {
	const [url, setUrl] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const readOnly = useReadOnly();
	const invalid = !/^https:\/\/\S+$/.test(url.trim());

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(errorMessage(err, t("coach.media.error")));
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
						{!readOnly && (
							<button
								type="button"
								disabled={busy}
								onClick={() => run(() => onRemove(link.id))}
								aria-label={t("coach.media.remove", { name: link.label || link.url })}
								className="min-h-11 shrink-0 cursor-pointer px-2 text-sm font-medium text-primary hover:underline disabled:opacity-50"
							>
								{t("coach.media.removeShort")}
							</button>
						)}
					</li>
				))}
			</ul>
			{!readOnly && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (invalid) return;
						void run(async () => {
							await onAdd({ url: url.trim(), label: null, kickoffOffsetSeconds: null });
							setUrl("");
						});
					}}
					className="flex flex-wrap items-end gap-3"
				>
					<div className="min-w-0 flex-1 basis-72">
						<Field
							label={t("coach.media.url")}
							value={url}
							onChange={setUrl}
							placeholder="https://drive.google.com/..."
							maxLength={500}
						/>
					</div>
					<Button type="submit" variant="outline" disabled={busy || invalid}>
						{t("coach.media.add")}
					</Button>
				</form>
			)}
		</section>
	);
}
