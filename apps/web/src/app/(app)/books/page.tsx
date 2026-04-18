import { Suspense } from "react";
import { BookFeed } from "@/components/books/book-feed";
import { BookLoading } from "@/components/books/book-loading";

export default function BooksPage() {
	return (
		<Suspense fallback={<BookLoading />}>
			<BookFeed />
		</Suspense>
	);
}
