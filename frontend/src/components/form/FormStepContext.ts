import { createContext, useContext } from "react";

export interface FormStepState {
	/** True once the visitor pressed "Continuar" with something missing; fields then show why. */
	readonly showErrors: boolean;
	readonly markAttempted: () => void;
}

export const FormStepContext = createContext<FormStepState | null>(null);

export function useFormStep(): FormStepState | null {
	return useContext(FormStepContext);
}
