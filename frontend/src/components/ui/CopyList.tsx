import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { Button } from "./Button";

export interface CopyRow {
	readonly label: string;
	/** As shown, spaces included. */
	readonly value: string;
	/** What is copied, when it isn't what is shown (an amount without the euro sign). */
	readonly copy?: string;
}

/** Values to type somewhere else, each with its own "Copiar", such as a Multibanco reference. */
export function CopyList({ rows }: Readonly<{ rows: readonly CopyRow[] }>) {
	return (
		<dl className="divide-y divide-border border border-outline">
			{rows.map((row) => (
				<div
					key={row.label}
					className="flex flex-wrap items-center gap-x-2 px-3 py-2 sm:gap-x-3 sm:px-4"
				>
					<dt className="text-body-md text-text-muted">{row.label}</dt>
					<dd className="ml-auto text-lg font-bold sm:text-xl whitespace-nowrap tabular-nums">
						{row.value}
					</dd>
					<dd>
						<CopyButton row={row} />
					</dd>
				</div>
			))}
		</dl>
	);
}

function CopyButton({ row }: Readonly<{ row: CopyRow }>) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const timer = setTimeout(() => setCopied(false), 2500);
		return () => clearTimeout(timer);
	}, [copied]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(row.copy ?? row.value.replace(/\s/g, ""));
			setCopied(true);
		} catch {
			// No clipboard (an old browser, or refused): the value is on the screen to type.
		}
	}

	return (
		<>
			<Button
				variant="link"
				className="min-h-11 w-15"
				aria-label={t("components.copyList.copyLabel", { what: row.label.toLowerCase() })}
				onClick={copy}
			>
				{copied ? t("components.copyList.copied") : t("components.copyList.copy")}
			</Button>
			<span role="status" className="sr-only">
				{copied ? t("components.copyList.copied") : ""}
			</span>
		</>
	);
}
