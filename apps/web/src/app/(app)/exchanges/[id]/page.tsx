import { redirect } from "next/navigation";
import { use } from "react";

import { ExchangeDetail } from "@/components/exchanges/exchange-detail";

export default function ExchangeDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = use(params);

	if (id === "new") {
		redirect("/exchanges/new");
	}

	return <ExchangeDetail id={id} />;
}
