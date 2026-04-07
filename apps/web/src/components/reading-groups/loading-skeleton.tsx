import { Skeleton } from "@/components/ui/skeleton";

export function LoadingSkeleton() {
	return (
		<div className="container mx-auto max-w-5xl space-y-8 p-6">
			<div className="flex items-center gap-4">
				<Skeleton className="h-10 w-24" />
			</div>
			<div className="grid gap-8 lg:grid-cols-3">
				<div className="space-y-4 lg:col-span-2">
					<Skeleton className="h-48 w-full rounded-lg" />
					<Skeleton className="h-64 w-full rounded-lg" />
				</div>
				<div className="space-y-4">
					<Skeleton className="h-32 w-full rounded-lg" />
					<Skeleton className="h-48 w-full rounded-lg" />
				</div>
			</div>
		</div>
	);
}
