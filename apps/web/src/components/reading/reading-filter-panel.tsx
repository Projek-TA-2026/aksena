import { Heart, SortAsc, SortDesc, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import {
	SORT_OPTIONS,
	type SortByValue,
	type SortOrderValue,
} from "./reading-list-content.shared";

interface FilterPanelProps {
	sortBy: SortByValue;
	onSortByChange: (value: SortByValue) => void;
	sortOrder: SortOrderValue;
	onSortOrderChange: () => void;
	favoritesOnly: boolean;
	onToggleFavorites: () => void;
	onClearAll: () => void;
}

export function FilterPanel({
	sortBy,
	onSortByChange,
	sortOrder,
	onSortOrderChange,
	favoritesOnly,
	onToggleFavorites,
	onClearAll,
}: FilterPanelProps) {
	return (
		<div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-border bg-card p-3">
			<div className="flex items-center gap-2">
				<span className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
					Sort
				</span>
				<Select
					onValueChange={(value) => onSortByChange(value as SortByValue)}
					value={sortBy}
				>
					<SelectTrigger className="h-8 w-[130px] rounded-lg border-2 border-border font-bold text-xs">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{SORT_OPTIONS.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Button
					className="h-8 w-8 rounded-lg border-2 border-border p-0"
					onClick={onSortOrderChange}
					size="sm"
					title={sortOrder === "asc" ? "Ascending order" : "Descending order"}
					variant="outline"
				>
					{sortOrder === "asc" ? (
						<SortAsc className="h-3.5 w-3.5" />
					) : (
						<SortDesc className="h-3.5 w-3.5" />
					)}
				</Button>
			</div>

			<div className="h-6 w-px bg-border" />

			<Button
				className={cn(
					"h-8 gap-1.5 rounded-lg border-2 font-extrabold text-xs",
					favoritesOnly
						? "border-destructive/50 bg-destructive/10"
						: "border-border"
				)}
				onClick={onToggleFavorites}
				size="sm"
				variant="outline"
			>
				<Heart
					className={cn(
						"h-3.5 w-3.5",
						favoritesOnly
							? "fill-destructive text-destructive"
							: "text-muted-foreground"
					)}
				/>
				Favorites
			</Button>

			{favoritesOnly ? (
				<Button
					className="h-8 gap-1 font-bold text-muted-foreground text-xs"
					onClick={onClearAll}
					size="sm"
					variant="ghost"
				>
					<X className="h-3 w-3" />
					Clear all
				</Button>
			) : null}
		</div>
	);
}
