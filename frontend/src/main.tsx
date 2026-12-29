import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { ScrollToTop } from "./components/ScrollToTop";
import "./styles/global.css";
import { installGlobalErrorReporting } from "./utils/clientErrors";
import { purgeSavedDrafts } from "./utils/savedDrafts";

installGlobalErrorReporting();
purgeSavedDrafts();

createRoot(document.getElementById("root") as HTMLElement).render(
	<StrictMode>
		<BrowserRouter>
			<ScrollToTop />
			<App />
		</BrowserRouter>
	</StrictMode>,
);
