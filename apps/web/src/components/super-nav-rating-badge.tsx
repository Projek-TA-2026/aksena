import { Star } from "lucide-react";

export function RatingBadge({ value }: { value: number }) {
	return (
		<span className="flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground">
			<Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
			{value.toFixed(1)}
		</span>
	);
}
