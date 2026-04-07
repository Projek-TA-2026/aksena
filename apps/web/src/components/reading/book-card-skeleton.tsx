import { Skeleton } from "@/components/ui/skeleton";

export function BookCardSkeleton() {
	return (
		<div className="overflow-hidden rounded-xl border-2 border-border bg-card shadow-sm">
			<div className="flex gap-3.5 p-3.5">
				<Skeleton className="h-28 w-[72px] shrink-0 rounded-lg border-2 border-border" />
				<div className="min-w-0 flex-1 space-y-2 py-1">
					<Skeleton className="h-4 w-3/4 rounded-md" />
					<Skeleton className="h-3 w-1/2 rounded-md" />
					<Skeleton className="mt-3 h-2.5 w-full rounded-md border-2 border-border" />
					<Skeleton className="h-3 w-1/4 rounded-md" />
				</div>
			</div>
		</div>
	);
}
