"use client";

import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export function StarRatingInput({
	value,
	onChange,
	disabled,
}: {
	value: number;
	onChange: (rating: number) => void;
	disabled?: boolean;
}) {
	return (
		<div className="flex gap-2">
			{[1, 2, 3, 4, 5].map((rating) => (
				<button
					className="focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
					disabled={disabled}
					key={rating}
					onClick={() => onChange(rating)}
					type="button"
				>
					<Star
						className={cn(
							"h-8 w-8 transition-colors",
							rating <= value
								? "fill-primary text-primary"
								: "fill-transparent text-muted-foreground hover:text-primary"
						)}
					/>
				</button>
			))}
		</div>
	);
}
