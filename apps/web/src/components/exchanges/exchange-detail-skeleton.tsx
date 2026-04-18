import { Skeleton } from "@/components/ui/skeleton";

export function ExchangeDetailSkeleton() {
	return (
		<div className="space-y-6">
			<div className="space-y-3">
				<Skeleton className="h-8 w-2/3" />
				<div className="flex gap-2">
					<Skeleton className="h-6 w-20 rounded-full" />
					<Skeleton className="h-6 w-20 rounded-full" />
				</div>
			</div>
			<Skeleton className="h-24 w-full rounded-lg" />
			<div className="grid gap-4 md:grid-cols-2">
				<Skeleton className="h-28 rounded-lg" />
				<Skeleton className="h-28 rounded-lg" />
			</div>
			<Skeleton className="h-40 rounded-lg" />
			<Skeleton className="h-40 rounded-lg" />
		</div>
	);
}
