import { useLocation, useNavigate } from "react-router";

/** Goes back to the page someone came from, or to [fallback] when this one was opened on its own. */
export function useGoBack(fallback: string): () => void {
	const navigate = useNavigate();
	const location = useLocation();
	return () => void (location.key === "default" ? navigate(fallback) : navigate(-1));
}
