import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { Icon, IconButton } from "@/components/ui";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { t } from "@/i18n";
import { formatDayMonth } from "@/utils/dateUtils";
import type { WhatsNewEntry } from "./entries";
import { useWhatsNew } from "./WhatsNewContext";

/**
 * The megaphone in a portal's top bar: a dot while there is something new, and the list of the
 * latest changes. A dot, not a count: beside the admin's bell, a number means work to do.
 * Not there at all until there is an entry this person can see.
 */
export function WhatsNewButton() {
	const { entries, unread, isOpen, open, close } = useWhatsNew();
	const buttonRef = useRef<HTMLButtonElement>(null);
	const closeAndReturn = () => {
		close();
		buttonRef.current?.focus();
	};
	useEscapeKey(isOpen, closeAndReturn);

	if (entries.length === 0) return null;
	const hasNews = unread.length > 0;

	return (
		<div className="relative print:hidden">
			<button
				ref={buttonRef}
				type="button"
				onClick={isOpen ? close : open}
				className="relative flex h-11 w-11 cursor-pointer items-center justify-center text-text-light transition hover:text-primary md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11"
				aria-label={hasNews ? t("whatsNew.buttonUnread") : t("whatsNew.title")}
				aria-expanded={isOpen}
			>
				<span className="relative flex">
					<Icon name="campaign" size={24} />
					{hasNews && (
						<span
							aria-hidden="true"
							className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-secondary-ink"
						/>
					)}
				</span>
			</button>
			{isOpen && <WhatsNewList onClose={closeAndReturn} />}
		</div>
	);
}

/** Opens like the bell's panel: under the button, or across the screen on a phone. */
function WhatsNewList({ onClose }: Readonly<{ onClose: () => void }>) {
	const { entries, marked, close } = useWhatsNew();
	const panelRef = useRef<HTMLElement>(null);
	// Opened from the button or from the card at the other end of the page: reading starts here.
	useEffect(() => panelRef.current?.focus(), []);

	return (
		<>
			<button
				type="button"
				aria-hidden="true"
				tabIndex={-1}
				className="fixed inset-0 z-30 cursor-default"
				onClick={close}
			/>
			<section
				ref={panelRef}
				tabIndex={-1}
				aria-label={t("whatsNew.title")}
				className="fixed inset-x-4 top-14 z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-border bg-surface shadow-xl outline-none sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-[36rem] sm:w-96"
			>
				<div className="flex items-center justify-between py-1 pl-4 pr-1">
					<h2 className="text-base font-semibold text-on-surface">{t("whatsNew.title")}</h2>
					<IconButton icon="close" size="md" label={t("whatsNew.close")} onClick={onClose} />
				</div>
				<ul>
					{entries.map((entry) => (
						<EntryItem
							key={entry.id}
							entry={entry}
							isNew={marked.has(entry.id)}
							onNavigate={close}
						/>
					))}
				</ul>
			</section>
		</>
	);
}

function EntryItem({
	entry,
	isNew,
	onNavigate,
}: Readonly<{ entry: WhatsNewEntry; isNew: boolean; onNavigate: () => void }>) {
	return (
		<li className="relative border-t border-border py-3.5 pl-8 pr-4">
			{isNew && (
				<span
					role="img"
					aria-label={t("whatsNew.new")}
					className="absolute left-3.5 top-5.5 h-2 w-2 rounded-full bg-secondary-ink"
				/>
			)}
			<h3 className="text-[15px] font-semibold leading-snug text-on-surface">{entry.title}</h3>
			<p className="mt-0.5 text-sm leading-5 text-on-surface-variant">{entry.text}</p>
			<div className="mt-2 flex items-baseline justify-between gap-3">
				{entry.link && (
					<Link
						to={entry.link.to}
						onClick={onNavigate}
						className="text-sm font-semibold text-primary underline underline-offset-2 dark:text-secondary"
					>
						{entry.link.label}
					</Link>
				)}
				<time dateTime={entry.date} className="ml-auto text-xs text-text-light">
					{formatDayMonth(entry.date)}
				</time>
			</div>
		</li>
	);
}
