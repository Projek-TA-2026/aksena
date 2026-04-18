import { Suspense } from "react";
import { ExchangesPageClient } from "@/components/exchanges/exchanges-page-client";

export default function ExchangesPage() {
	return (
		<Suspense>
			<ExchangesPageClient />
		</Suspense>
	);
}
