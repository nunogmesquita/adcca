import { Link } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { Alert } from "@/components/ui";
import { t } from "@/i18n";

/** Shown to an account that has no coach record, such as an admin who opened the coach panel. */
export function NotACoachNotice() {
	const { user } = useAuth();

	return (
		<Alert tone="info">
			<p>{t("coach.notACoach.message")}</p>
			{user?.isAdmin && (
				<Link to="/admin" className="mt-1 inline-block font-semibold underline">
					{t("coach.notACoach.backToAdmin")}
				</Link>
			)}
		</Alert>
	);
}
