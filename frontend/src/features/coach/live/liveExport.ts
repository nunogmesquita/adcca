import { csvCell } from "@/components/table/csv";
import { t } from "@/i18n";
import { downloadBlob, safeName } from "@/utils/pdfUtils";
import { hourText, lisbonParts } from "../calendar/calendarDates";
import type { LiveEvent } from "./liveGame";
import type { LivePlayer } from "./livePlayers";
import type { ArchivedLog } from "./liveQueue";

// The shared encoder: athlete and opponent names are typed by parents and coaches, and a name
// starting with "=" must not run as a formula in Excel.
const cell = csvCell;

/** A log as CSV, one line per row, with players by name where the call-up still knows them. */
export function logCsv(
	lines: readonly LiveEvent[],
	players: readonly LivePlayer[],
	teamName: string,
	opponent: string,
): string {
	const names = new Map(players.map((p) => [p.id, p.name]));
	const name = (id: string | null) => (id ? (names.get(id) ?? id) : "");
	const rows = lines.map((e) =>
		[
			String(e.half),
			`${Math.floor(e.second / 60)}'${String(e.second % 60).padStart(2, "0")}`,
			e.team ? (e.team === "US" ? teamName : opponent) : "",
			t(`coach.live.event.${e.type}`),
			e.outcome ? t(`coach.live.outcome.${e.outcome as "JOGADA"}`) : "",
			name(e.athleteId),
			name(e.athleteInId),
			e.recordedAt,
		]
			.map(cell)
			.join(";"),
	);
	return [t("coach.live.exportHeader"), ...rows].join("\n");
}

export function exportArchive(
	archive: ArchivedLog,
	players: readonly LivePlayer[],
	teamName: string,
	opponent: string,
) {
	const csv = logCsv(archive.lines, players, teamName, opponent);
	const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
	downloadBlob(blob, `${safeName(`registo ${teamName} ${opponent}`)}.csv`);
}

/** "312 linhas, de 11h02 a 12h14": how much of a log there is and when it was recorded. */
export function logSpan(lines: readonly LiveEvent[]): string {
	const times = lines.map((e) => e.recordedAt).sort();
	const clock = (instant = "") => hourText(lisbonParts(instant).time);
	return t("coach.live.conflict.span", {
		count: String(lines.length),
		from: clock(times[0]),
		to: clock(times.at(-1)),
	});
}
