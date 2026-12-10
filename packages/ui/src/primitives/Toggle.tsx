import { Switch } from "radix-ui";

export interface ToggleProps {
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	label: string;
	disabled?: boolean;
	dataRef?: string;
}

export function Toggle({ checked, onCheckedChange, label, disabled, dataRef }: ToggleProps) {
	return (
		<Switch.Root
			className="kb-switch"
			checked={checked}
			onCheckedChange={onCheckedChange}
			aria-label={label}
			disabled={disabled}
			data-ref={dataRef}
		>
			<Switch.Thumb className="kb-switch__thumb" />
		</Switch.Root>
	);
}
