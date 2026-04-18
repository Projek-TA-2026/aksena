import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_CARDS = [{ id: "s1" }, { id: "s2" }, { id: "s3" }, { id: "s4" }];

export function BookDetailsSkeleton() {
	return (
		<div className="space-y-8">
			<div className="space-y-4">
				<Skeleton className="h-12 w-3/4" />
				<Skeleton className="h-6 w-1/2" />
				<Skeleton className="h-6 w-32" />
			</div>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				{SKELETON_CARDS.map((card) => (
					<Skeleton className="h-16 rounded-lg" key={card.id} />
				))}
			</div>
			<Skeleton className="h-24 w-full rounded-lg" />
			<div className="flex gap-4">
				<Skeleton className="h-12 flex-1 rounded-md" />
				<Skeleton className="h-12 w-12 rounded-md" />
			</div>
			<div className="space-y-4">
				<Skeleton className="h-6 w-24" />
				<Skeleton className="h-24 w-full" />
			</div>
		</div>
	);
}
