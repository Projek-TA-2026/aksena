import { BookOpen, Search, X } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { TABS, type TabValue } from "./reading-list-content.shared";

const EMPTY_MESSAGES: Record<TabValue, { title: string; subtitle: string }> = {
	READING: {
		title: "No active quests",
		subtitle: "Start a new reading adventure!",
	},
	WANT_TO_READ: {
		title: "Your quest board is empty",
		subtitle: "Discover books to add to your queue",
	},
	COMPLETED: {
		title: "No quests cleared yet",
		subtitle: "Finish a book to earn XP!",
	},
	DROPPED: {
		title: "Nothing abandoned",
		subtitle: "Books you set aside will appear here",
	},
};

export function EmptyState({
	tab,
	hasFilters,
	onClearFilters,
}: {
	tab: TabValue;
	hasFilters: boolean;
	onClearFilters: () => void;
}) {
	const tabInfo =
		TABS.find((currentTab) => currentTab.value === tab) ?? TABS[0];
	const Icon = tabInfo.icon;

	if (hasFilters) {
		return (
			<div className="py-16 text-center">
				<div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-border bg-muted shadow-sm">
					<Search className="h-7 w-7 text-muted-foreground" />
				</div>
				<p className="font-extrabold text-sm">No matches found</p>
				<p className="mt-1 text-muted-foreground text-xs">
					Try adjusting your search or filters
				</p>
				<Button
					className="mt-4 gap-1.5 rounded-lg border-2 border-border font-extrabold text-xs"
					onClick={onClearFilters}
					size="sm"
					variant="outline"
				>
					<X className="h-3.5 w-3.5" />
					Clear filters
				</Button>
			</div>
		);
	}

	const message = EMPTY_MESSAGES[tab];

	return (
		<div className="py-16 text-center">
			<div
				className={cn(
					"mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-border bg-gradient-to-br shadow-sm",
					tabInfo.gradient
				)}
				style={{ animation: "lego-bounce 2s ease-in-out infinite" }}
			>
				<Icon className={cn("h-7 w-7", tabInfo.color)} />
			</div>
			<p className="font-extrabold text-sm">{message.title}</p>
			<p className="mt-1 text-muted-foreground text-xs">{message.subtitle}</p>
			<Link href="/books">
				<Button
					className="mt-4 gap-1.5 rounded-lg border-2 font-extrabold text-xs"
					size="sm"
				>
					<BookOpen className="h-3.5 w-3.5" />
					Browse Books
				</Button>
			</Link>
		</div>
	);
}
