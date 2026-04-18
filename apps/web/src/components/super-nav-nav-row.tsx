import type { NavResult, ResultRowProps } from "./super-nav.types";
import { EnterHint } from "./super-nav-enter-hint";
import { getResultRowClassName } from "./super-nav-row-class-name";

export function NavRow({
	item,
	isSelected,
	onSelect,
	onMouseEnter,
}: ResultRowProps<NavResult>) {
	return (
		<button
			className={getResultRowClassName(isSelected)}
			data-supernav-item
			onClick={onSelect}
			onMouseEnter={onMouseEnter}
			type="button"
		>
			<item.data.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
			<div className="flex flex-1 flex-col">
				<span className="font-medium text-xs">{item.data.name}</span>
				<span className="text-[10px] text-muted-foreground">
					{item.data.description}
				</span>
			</div>
			{isSelected && <EnterHint />}
		</button>
	);
}
