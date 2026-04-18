"use client";

import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export function StarDisplay({
	rating,
	size = "sm",
}: {
	rating: number;
	size?: "sm" | "md";
}) {
	const stars = [1, 2, 3, 4, 5];
	const sizeClass = size === "sm" ? "h-4 w-4" : "h-5 w-5";

	return (
		<div className="flex">
			{stars.map((star) => (
				<Star
					className={cn(
						sizeClass,
						star <= Math.floor(rating)
							? "fill-primary text-primary"
							: "fill-muted-foreground text-muted-foreground"
					)}
					key={star}
				/>
			))}
		</div>
	);
}
