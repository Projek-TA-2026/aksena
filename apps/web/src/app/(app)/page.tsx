import { Suspense } from "react";
import { HomeContent } from "@/components/home/home-content";
import { HomeLoadingSkeleton } from "@/components/home/home-loading-skeleton";

export default function Home() {
	return (
		<Suspense fallback={<HomeLoadingSkeleton />}>
			<HomeContent />
		</Suspense>
	);
}
