import type { BookDetailPageProps } from "@/components/book-detail/book-detail-page.types";
import { BookDetailPageClient } from "@/components/book-detail/book-detail-page-client";

export default async function BookDetailPage({ params }: BookDetailPageProps) {
	const { id } = await params;

	return <BookDetailPageClient id={id} />;
}
