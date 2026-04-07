import { BookOpen, type LucideIcon, Sparkles, Trophy, X } from "lucide-react";

export const PAGE_SIZE = 20;
export const STALE_TIME = 30_000;

export const TAB_VALUES = [
	"READING",
	"WANT_TO_READ",
	"COMPLETED",
	"DROPPED",
] as const;

export type TabValue = (typeof TAB_VALUES)[number];

interface TabConfig {
	label: string;
	value: TabValue;
	icon: LucideIcon;
	color: string;
	gradient: string;
}

export const TABS: readonly TabConfig[] = [
	{
		label: "Reading",
		value: "READING",
		icon: BookOpen,
		color: "text-emerald-500",
		gradient: "from-emerald-500/20 to-emerald-600/5",
	},
	{
		label: "Want to Read",
		value: "WANT_TO_READ",
		icon: Sparkles,
		color: "text-violet-500",
		gradient: "from-violet-500/20 to-violet-600/5",
	},
	{
		label: "Completed",
		value: "COMPLETED",
		icon: Trophy,
		color: "text-amber-500",
		gradient: "from-amber-500/20 to-amber-600/5",
	},
	{
		label: "Dropped",
		value: "DROPPED",
		icon: X,
		color: "text-rose-400",
		gradient: "from-rose-400/20 to-rose-500/5",
	},
];

export const SORT_BY_VALUES = [
	"addedAt",
	"title",
	"author",
	"rating",
	"progress",
] as const;

export type SortByValue = (typeof SORT_BY_VALUES)[number];

export const SORT_ORDER_VALUES = ["asc", "desc"] as const;

export type SortOrderValue = (typeof SORT_ORDER_VALUES)[number];

interface SortOption {
	label: string;
	value: SortByValue;
}

export const SORT_OPTIONS: readonly SortOption[] = [
	{ label: "Recently Added", value: "addedAt" },
	{ label: "Title", value: "title" },
	{ label: "Author", value: "author" },
	{ label: "Rating", value: "rating" },
	{ label: "Progress", value: "progress" },
];

export interface ReadingStats {
	totalBooks: number;
	currentlyReading: number;
	completedBooks: number;
	totalReadingTime: number;
	statusCounts: Record<TabValue, number>;
}

export interface ReadingListBook {
	id: string;
	rating: number | null;
	isFavorite: boolean;
	book: {
		id: string;
		title: string;
		authors: string[];
		coverUrl: string | null;
		genres: string[];
		pageCount: number | null;
		isEbook?: boolean;
		ebookUrl?: string | null;
	};
	progress: {
		percentage: number;
		currentPage: number;
		totalPages: number;
	} | null;
}

export const getProgressBarColor = (percentage: number): string => {
	if (percentage >= 80) {
		return "bg-gradient-to-r from-emerald-400 to-emerald-500";
	}

	if (percentage >= 50) {
		return "bg-gradient-to-r from-amber-400 to-emerald-400";
	}

	if (percentage >= 25) {
		return "bg-gradient-to-r from-orange-400 to-amber-400";
	}

	return "bg-gradient-to-r from-rose-400 to-orange-400";
};

export const STAR_VALUES = [1, 2, 3, 4, 5] as const;
