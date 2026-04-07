import { Skeleton } from "@/components/ui/skeleton";

export function ReadingListContentLoading() {
	return (
		<div className="container px-4 py-6">
			{/* Header card skeleton */}
			<Skeleton className="mb-5 h-24 w-full rounded-2xl border-2 border-border" />
			{/* XP bar skeleton */}
			<Skeleton className="mb-5 h-24 w-full rounded-2xl border-2 border-border" />
			{/* Stats grid skeleton */}
			<div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				{Array.from({ length: 4 }).map((_, index) => (
					<Skeleton
						className="h-[76px] rounded-xl border-2 border-border"
						key={`stat-sk-${String(index)}`}
					/>
				))}
			</div>
			{/* Tab switcher skeleton */}
			<Skeleton className="mb-4 h-12 w-full rounded-xl border-2 border-border" />
			{/* Search bar skeleton */}
			<Skeleton className="mb-4 h-9 w-full rounded-lg border-2 border-border" />
			{/* Book cards skeleton */}
			<div className="space-y-3">
				{Array.from({ length: 4 }).map((_, index) => (
					<Skeleton
						className="h-[140px] rounded-xl border-2 border-border"
						key={`book-sk-${String(index)}`}
					/>
				))}
			</div>
		</div>
	);
}
