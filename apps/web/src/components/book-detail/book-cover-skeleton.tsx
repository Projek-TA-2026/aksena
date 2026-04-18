import { Skeleton } from "@/components/ui/skeleton";

export function BookCoverSkeleton() {
	return (
		<div className="sticky top-24 space-y-4">
			<Skeleton className="aspect-[2/3] w-full rounded-xl" />
			<Skeleton className="h-10 w-full rounded-md" />
		</div>
	);
}
