import { Link } from "react-router";
import type { CoachTodo } from "@/api/coachPhysical";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { groupMissingAttendance, todoHref, todoText } from "../physical/physical";

interface CoachTodosProps {
	readonly todos: readonly CoachTodo[] | null;
	readonly error: string | null;
}

/** What needs doing across the coach's teams, each item leading to where it is done. */
export function CoachTodos({ todos, error }: CoachTodosProps) {
	if (error) return <Alert>{error}</Alert>;
	if (todos === null) return null;
	// The unfinished profile is shown above, in its own notice.
	const items = groupMissingAttendance(todos).filter((todo) => todoHref(todo) !== null);

	return (
		<section aria-labelledby="coach-todos-heading" className="space-y-3">
			<h2 id="coach-todos-heading" className="text-lg font-semibold text-on-surface">
				{t("coach.todos.title")}
			</h2>
			{items.length === 0 ? (
				<p className="text-sm text-text-light">{t("coach.todos.empty")}</p>
			) : (
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{items.map((todo) => (
						<li key={`${todo.type}-${todo.eventId ?? todo.athleteId ?? todo.teamId}`}>
							<Link
								to={todoHref(todo) as string}
								className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-sm text-on-surface transition hover:bg-surface-dim"
							>
								<span>{todoText(todo)}</span>
								<span
									className="material-symbols-outlined text-[18px] text-text-light"
									aria-hidden="true"
								>
									chevron_right
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
