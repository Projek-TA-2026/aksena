import { Filter, Search, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilterPanel } from "./reading-filter-panel";
import type {
	SortByValue,
	SortOrderValue,
} from "./reading-list-content.shared";

export function SearchToolbar({
	searchQuery,
	onSearchChange,
	showFilters,
	onToggleFilters,
	favoritesOnly,
	onToggleFavorites,
	sortBy,
	onSortByChange,
	sortOrder,
	onSortOrderChange,
	onClearAll,
}: {
	searchQuery: string;
	onSearchChange: (value: string) => void;
	showFilters: boolean;
	onToggleFilters: () => void;
	favoritesOnly: boolean;
	onToggleFavorites: () => void;
	sortBy: SortByValue;
	onSortByChange: (value: SortByValue) => void;
	sortOrder: SortOrderValue;
	onSortOrderChange: () => void;
	onClearAll: () => void;
}) {
	return (
		<div className="mb-4 space-y-3">
			<div className="flex gap-2">
				<div className="relative flex-1">
					<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="h-9 rounded-lg border-2 border-border bg-muted/50 pl-9 font-medium text-sm"
						onChange={(event) => onSearchChange(event.target.value)}
						placeholder="Search by title or author..."
						value={searchQuery}
					/>
					{searchQuery ? (
						<button
							className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
							onClick={() => onSearchChange("")}
							type="button"
						>
							<X className="h-3.5 w-3.5" />
						</button>
					) : null}
				</div>
				<Button
					className="h-9 gap-1.5 rounded-lg border-2 border-border font-extrabold text-xs"
					onClick={onToggleFilters}
					size="sm"
					variant={showFilters || favoritesOnly ? "default" : "outline"}
				>
					<Filter className="h-3.5 w-3.5" />
					Filters
					{favoritesOnly ? (
						<Badge
							className="h-4 rounded-md border-2 px-1 font-extrabold text-[0.55rem]"
							variant="secondary"
						>
							1
						</Badge>
					) : null}
				</Button>
			</div>

			{showFilters ? (
				<FilterPanel
					favoritesOnly={favoritesOnly}
					onClearAll={onClearAll}
					onSortByChange={onSortByChange}
					onSortOrderChange={onSortOrderChange}
					onToggleFavorites={onToggleFavorites}
					sortBy={sortBy}
					sortOrder={sortOrder}
				/>
			) : null}
		</div>
	);
}
