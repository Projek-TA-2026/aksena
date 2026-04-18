import { MapPin } from "lucide-react";
import type { LibraryResult, ResultRowProps } from "./super-nav.types";
import { EnterHint } from "./super-nav-enter-hint";
import { RatingBadge } from "./super-nav-rating-badge";
import { getResultRowClassName } from "./super-nav-row-class-name";

export function LibraryRow({
	item,
	isSelected,
	onSelect,
	onMouseEnter,
}: ResultRowProps<LibraryResult>) {
	const location = [item.city, item.province].filter(Boolean).join(", ");

	return (
		<button
			className={getResultRowClassName(isSelected)}
			data-supernav-item
			onClick={onSelect}
			onMouseEnter={onMouseEnter}
			type="button"
		>
			<div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted">
				<MapPin className="h-3 w-3 text-muted-foreground" />
			</div>
			<div className="flex flex-1 flex-col overflow-hidden">
				<span className="truncate font-medium text-xs">{item.name}</span>
				<span className="truncate text-[10px] text-muted-foreground">
					{location || item.type_}
				</span>
			</div>
			{item.rating != null && item.rating > 0 && (
				<RatingBadge value={item.rating} />
			)}
			{isSelected && <EnterHint />}
		</button>
	);
}
