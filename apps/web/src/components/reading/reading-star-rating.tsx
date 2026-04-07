import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

import { STAR_VALUES } from "./reading-list-content.shared";

interface StarRatingProps {
	id: string;
	rating: number;
}

export function StarRating({ id, rating }: StarRatingProps) {
	return (
		<div className="mt-2 flex items-center gap-0.5">
			{STAR_VALUES.map((value) => (
				<Star
					className={cn(
						"h-3.5 w-3.5",
						value <= rating
							? "fill-secondary text-secondary"
							: "text-muted-foreground/30"
					)}
					key={`star-${id}-${String(value)}`}
				/>
			))}
			<span className="ml-1 font-bold text-[0.6rem] text-muted-foreground">
				{rating.toFixed(1)}
			</span>
		</div>
	);
}
