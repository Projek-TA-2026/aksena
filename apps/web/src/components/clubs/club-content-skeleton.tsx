import { Skeleton } from "@/components/ui/skeleton";

export function ClubContentSkeleton() {
	return (
		<div className="min-h-screen bg-[#0f1419] font-sans text-white">
			<header className="sticky top-0 z-50 flex h-16 items-center justify-between border-white/10 border-b bg-[#0f1419]/95 px-4 backdrop-blur-sm md:px-8">
				<Skeleton className="h-8 w-24" />
				<Skeleton className="h-8 w-8" />
			</header>
			<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
				<div className="flex flex-col gap-6 md:flex-row md:items-start">
					<Skeleton className="h-32 w-32 rounded-xl" />
					<div className="flex-1 space-y-4">
						<Skeleton className="h-8 w-48" />
						<Skeleton className="h-4 w-32" />
						<Skeleton className="h-16 w-full max-w-lg" />
						<div className="flex gap-2">
							<Skeleton className="h-8 w-20" />
							<Skeleton className="h-8 w-20" />
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}
