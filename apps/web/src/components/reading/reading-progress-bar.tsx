import { Zap } from "lucide-react";

import { cn } from "@/lib/utils";

import { getProgressBarColor } from "./reading-list-content.shared";

interface ProgressBarProps {
	currentPage: number;
	totalPages: number;
	percentage: number;
}

export function ProgressBar({
	currentPage,
	totalPages,
	percentage,
}: ProgressBarProps) {
	return (
		<div className="mt-2.5">
			<div className="mb-1 flex items-center justify-between text-[0.6rem]">
				<span className="flex items-center gap-1 font-bold text-muted-foreground">
					<Zap className="h-2.5 w-2.5 text-primary" />
					p. {currentPage} / {totalPages || "?"}
				</span>
				<span className="font-extrabold text-primary">
					{percentage.toFixed(0)}%
				</span>
			</div>
			{/* Chunky progress bar with LEGO segment notches */}
			<div className="relative h-2.5 overflow-hidden rounded-md border-2 border-border bg-muted">
				<div
					className={cn(
						"h-full rounded-sm transition-all duration-500 ease-out",
						getProgressBarColor(percentage)
					)}
					style={{ width: `${percentage}%` }}
				/>
				{/* Segment marks */}
				<div className="pointer-events-none absolute inset-0 flex">
					{Array.from({ length: 5 }).map((_, i) => (
						<div
							className="flex-1 border-foreground/[0.06] border-r last:border-r-0"
							key={`prog-seg-${String(i)}`}
						/>
					))}
				</div>
			</div>
		</div>
	);
}
