import { type ReactNode, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router";
import { getParentVerificationToken } from "@/api/parentVerification";
import { Alert, BackButton } from "@/components/ui";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { useForwardPreselection } from "../activityPreselection";
import { EnrollmentPageFrame } from "./EnrollmentPageFrame";

interface OwnAthletePageProps<T> {
	/** The page where the athlete was picked: Voltar goes there, and so does verifying again. */
	readonly searchPath: string;
	readonly load: (athleteId: string, token: string) => Promise<T>;
	readonly children: (loaded: T) => ReactNode;
}

/**
 * An enrolment page about one of the parent's athletes, the one in the address. The server only
 * shows an athlete to their verified parent, so without a live token the parent verifies again.
 */
export function OwnAthletePage<T>({ searchPath, load, children }: OwnAthletePageProps<T>) {
	const { id = "" } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();
	const token = useMemo(() => (id ? getParentVerificationToken() : undefined), [id]);
	const { status, data, error } = useAsync(() => load(id, token ?? ""), [id], Boolean(token));

	useEffect(() => {
		if (!token) navigate(portal.verify(searchPath), { replace: true });
	}, [token, navigate, portal, searchPath]);

	return (
		<EnrollmentPageFrame>
			{status === "loading" && (
				<p className="text-body-md text-center text-on-surface-variant">
					{t("enrollment.loadingAthlete")}
				</p>
			)}
			{status === "error" && (
				<div className="space-y-4">
					<Alert>{errorMessage(error, t("enrollment.errorLoadAthlete"))}</Alert>
					<BackButton to={portal.done(forward(searchPath))} />
				</div>
			)}
			{status === "ready" && children(data)}
		</EnrollmentPageFrame>
	);
}
