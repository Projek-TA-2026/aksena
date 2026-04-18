import { Skeleton } from "@/components/ui/skeleton";

export function ProfileSkeleton() {
	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				<header className="sticky top-0 z-10 border-border/40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
					<div className="container mx-auto flex items-center justify-between px-6 py-4">
						<Skeleton className="h-10 w-24" />
					</div>
				</header>
				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto flex flex-col items-center space-y-10 p-8">
						<div className="flex flex-col items-center text-center">
							<Skeleton className="mb-5 h-32 w-32 rounded-full" />
							<Skeleton className="mb-2 h-8 w-48" />
							<Skeleton className="h-4 w-32" />
						</div>
						<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
							<Skeleton className="h-24 rounded-lg" />
							<Skeleton className="h-24 rounded-lg" />
							<Skeleton className="h-24 rounded-lg" />
						</div>
						<div className="w-full space-y-6">
							<Skeleton className="h-6 w-32" />
							<div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
								{[1, 2, 3, 4].map((item) => (
									<Skeleton className="aspect-2/3 rounded-lg" key={item} />
								))}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
