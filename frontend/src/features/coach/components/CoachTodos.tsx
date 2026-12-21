import { Link } from "react-router";
import type { CoachTodo } from "@/api/coachPhysical";
import { EmptyState, Icon } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { groupMissingAttendance, todoHref, todoText } from "../physical/physical";

interface CoachTodosProps {
	readonly todos: readonly CoachTodo[] | null;
	readonly error: string | null;
	/** Not recording an injury from a live game: the alert goes for good. */
	readonly onWaive?: (todo: CoachTodo) => void;
	/** Ends a game left running, straight from its alert. */
	readonly onFinishGame?: (todo: CoachTodo) => void;
}

/** Most pressing first: a game left open, then injuries, then the rest as they came. */
const URGENCY: Partial<Record<CoachTodo["type"], number>> = {
	GAME_STILL_LIVE: 0,
	INJURY_TO_RECORD: 1,
	INJURY_OPEN: 2,
	CALLUP_MISSING: 3,
	EFFORT_MISSING: 4,
};

const TONE: Partial<Record<CoachTodo["type"], string>> = {
	GAME_STILL_LIVE: "bg-status-danger-bg text-status-danger-text",
	INJURY_TO_RECORD: "bg-status-danger-bg text-status-danger-text",
	INJURY_OPEN: "bg-status-danger-bg text-status-danger-text",
	CALLUP_MISSING: "bg-status-warning-bg text-status-warning-text",
	EFFORT_MISSING: "bg-status-warning-bg text-status-warning-text",
};

/** What needs doing across the coach's teams, each item leading to where it is done. */
export function CoachTodos({ todos, error, onWaive, onFinishGame }: CoachTodosProps) {
	if (error) return <Alert>{error}</Alert>;
	if (todos === null) return null;
	// The unfinished profile is shown above, in its own notice.
	const items = groupMissingAttendance(todos)
		.filter((todo) => todoHref(todo) !== null)
		.map((todo, i) => ({ todo, i }))
		.sort((a, b) => (URGENCY[a.todo.type] ?? 9) - (URGENCY[b.todo.type] ?? 9) || a.i - b.i)
		.map(({ todo }) => todo);

	return (
		<section aria-labelledby="coach-todos-heading" className="space-y-3">
			<h2 id="coach-todos-heading" className="text-lg font-semibold text-on-surface">
				{t("coach.todos.title")}
			</h2>
			{items.length === 0 ? (
				<EmptyState variant="section" message={t("coach.todos.empty")} />
			) : (
				<ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
					{items.map((todo) => (
						<li
							key={`${todo.type}-${todo.eventId ?? ""}-${todo.athleteId ?? ""}-${todo.teamId}`}
							className={`flex items-center ${TONE[todo.type] ?? "text-on-surface"}`}
						>
							<Link
								to={todoHref(todo) as string}
								className="flex min-h-12 flex-1 items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-surface-dim/60"
							>
								<span>{todoText(todo)}</span>
								<Icon name="chevron_right" size={18} className="opacity-70" />
							</Link>
							{todo.type === "GAME_STILL_LIVE" && onFinishGame && (
								<button
									type="button"
									onClick={() => onFinishGame(todo)}
									aria-label={t("coach.todos.finishGameLabel", { opponent: todo.detail ?? "" })}
									className="mr-2 min-h-11 shrink-0 rounded-lg border border-current px-3 text-xs font-semibold hover:bg-surface-dim/60"
								>
									{t("coach.todos.finishGame")}
								</button>
							)}
							{todo.type === "INJURY_TO_RECORD" && onWaive && (
								<button
									type="button"
									onClick={() => onWaive(todo)}
									aria-label={t("coach.todos.waiveLabel", { athlete: todo.athleteName ?? "" })}
									className="mr-2 min-h-11 shrink-0 rounded-lg px-3 text-xs font-medium underline-offset-2 hover:underline"
								>
									{t("coach.todos.waive")}
								</button>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
