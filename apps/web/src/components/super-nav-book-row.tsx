import { Book } from "lucide-react";
import Image from "next/image";
import { getBookCoverUrl } from "@/lib/image";
import type { BookResult, ResultRowProps } from "./super-nav.types";
import { EnterHint } from "./super-nav-enter-hint";
import { RatingBadge } from "./super-nav-rating-badge";
import { getResultRowClassName } from "./super-nav-row-class-name";

export function BookRow({
	item,
	isSelected,
	onSelect,
	onMouseEnter,
}: ResultRowProps<BookResult>) {
	const coverUrl = getBookCoverUrl(item.coverUrl);

	return (
		<button
			className={getResultRowClassName(isSelected)}
			data-supernav-item
			onClick={onSelect}
			onMouseEnter={onMouseEnter}
			type="button"
		>
			{coverUrl ? (
				<div className="relative h-8 w-6 shrink-0 overflow-hidden rounded-sm bg-muted">
					<Image
						alt={item.title}
						className="object-cover"
						fill
						sizes="24px"
						src={coverUrl}
					/>
				</div>
			) : (
				<div className="flex h-8 w-6 shrink-0 items-center justify-center rounded-sm bg-muted">
					<Book className="h-3 w-3 text-muted-foreground" />
				</div>
			)}
			<div className="flex flex-1 flex-col overflow-hidden">
				<span className="truncate font-medium text-xs">{item.title}</span>
				<span className="truncate text-[10px] text-muted-foreground">
					{item.authors.length > 0 ? item.authors.join(", ") : "Unknown author"}
				</span>
			</div>
			{item.averageRating != null && item.averageRating > 0 && (
				<RatingBadge value={item.averageRating} />
			)}
			{isSelected && <EnterHint />}
		</button>
	);
}
