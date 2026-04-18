"use client";

import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import {
	ArrowRightLeft,
	Book,
	Flame,
	Home,
	Library,
	Loader2,
	Map as MapIcon,
	Search,
	Settings,
	Trophy,
	User,
	Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { useEventListener } from "@/hooks";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import type { NavItem, ResultItem } from "./super-nav.types";
import { ResultRow } from "./super-nav-result-row";

// ---------------------------------------------------------------------------
// Static page navigation items
// ---------------------------------------------------------------------------

const NAV_ITEMS_PUBLIC: readonly NavItem[] = [
	{
		name: "Home",
		href: "/",
		icon: Home,
		description: "Dashboard overview",
		category: "Pages",
	},
	{
		name: "Books",
		href: "/books",
		icon: Book,
		description: "Browse all books",
		category: "Pages",
	},
	{
		name: "Map",
		href: "/libraries",
		icon: MapIcon,
		description: "Nearby libraries",
		category: "Pages",
	},
	{
		name: "Community",
		href: "/community",
		icon: Users,
		description: "Community hub",
		category: "Pages",
	},
	{
		name: "Brainrot Mode",
		href: "/brainrot",
		icon: Flame,
		description: "Quick discovery feed",
		category: "Pages",
	},
] as const;

const NAV_ITEMS_AUTH: readonly NavItem[] = [
	{
		name: "My Library",
		href: "/reading",
		icon: Library,
		description: "Your reading collection",
		category: "Pages",
	},
	{
		name: "Exchanges",
		href: "/exchanges",
		icon: ArrowRightLeft,
		description: "Book exchanges",
		category: "Pages",
	},
	{
		name: "Profile",
		href: "/profile",
		icon: User,
		description: "Your profile",
		category: "Account",
	},
	{
		name: "Settings",
		href: "/settings",
		icon: Settings,
		description: "App settings",
		category: "Account",
	},
	{
		name: "Achievements",
		href: "/achievements",
		icon: Trophy,
		description: "Your badges & milestones",
		category: "Account",
	},
] as const;

const SEARCH_LIMIT = 5;
const DEBOUNCE_MS = 300;

// ---------------------------------------------------------------------------
// Result builders — extracted to reduce cognitive complexity
// ---------------------------------------------------------------------------

function buildNavResults(
	query: string,
	navItems: readonly NavItem[]
): ResultItem[] {
	const q = query.toLowerCase();
	return navItems
		.filter(
			(item) =>
				item.name.toLowerCase().includes(q) ||
				item.description.toLowerCase().includes(q) ||
				item.category.toLowerCase().includes(q)
		)
		.map((item) => ({
			type: "nav" as const,
			data: item,
			category: item.category,
		}));
}

function buildBookResults(
	books: {
		id: string;
		title: string;
		authors: string[];
		coverUrl: string | null;
		averageRating: number | null;
	}[]
): ResultItem[] {
	return books.map((book) => ({
		type: "book" as const,
		id: book.id,
		title: book.title,
		authors: book.authors,
		coverUrl: book.coverUrl,
		averageRating: book.averageRating,
		category: "Books" as const,
	}));
}

function buildUserResults(
	users: {
		id: string;
		name: string | null;
		image: string | null;
		bio: string | null;
	}[]
): ResultItem[] {
	return users.map((user) => ({
		type: "user" as const,
		id: user.id,
		name: user.name ?? "Unknown",
		image: user.image,
		bio: user.bio,
		category: "Users" as const,
	}));
}

function buildLibraryResults(
	libraries: {
		id: string;
		name: string;
		city: string | null;
		province: string | null;
		type: string;
		rating: number | null;
	}[]
): ResultItem[] {
	return libraries.map((lib) => ({
		type: "library" as const,
		id: lib.id,
		name: lib.name,
		city: lib.city,
		province: lib.province,
		type_: lib.type,
		rating: lib.rating,
		category: "Libraries" as const,
	}));
}

function getResultHref(item: ResultItem): string {
	switch (item.type) {
		case "nav": {
			return item.data.href;
		}
		case "book": {
			return `/books/${item.id}`;
		}
		case "user": {
			return `/user/${item.id}`;
		}
		case "library": {
			return "/libraries";
		}
		default: {
			return "/";
		}
	}
}

function getResultKey(item: ResultItem): string {
	switch (item.type) {
		case "nav": {
			return `nav-${item.data.href}`;
		}
		case "book": {
			return `book-${item.id}`;
		}
		case "user": {
			return `user-${item.id}`;
		}
		case "library": {
			return `lib-${item.id}`;
		}
		default: {
			return "unknown";
		}
	}
}

function groupByCategory(items: ResultItem[]): Map<string, ResultItem[]> {
	const map = new Map<string, ResultItem[]>();
	for (const item of items) {
		const cat = item.category;
		const existing = map.get(cat) ?? [];
		existing.push(item);
		map.set(cat, existing);
	}
	return map;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SuperNav() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [selectedIndex, setSelectedIndex] = useState(0);
	const router = useRouter();
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const { data: session } = authClient.useSession();

	const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
	const isSearching = debouncedQuery.trim().length > 0;

	const navItems = useMemo(() => {
		if (session?.user) {
			return [...NAV_ITEMS_PUBLIC, ...NAV_ITEMS_AUTH] as NavItem[];
		}
		return [...NAV_ITEMS_PUBLIC] as NavItem[];
	}, [session?.user]);

	const { data: unifiedSearchData, isFetching } = useQuery({
		...orpc.search.unifiedSearch.queryOptions({
			input: { query: debouncedQuery, limit: SEARCH_LIMIT },
		}),
		enabled: isSearching && open,
		staleTime: 30_000,
		placeholderData: (prev) => prev,
	});

	// -----------------------------------------------------------------------
	// Build flat list of results
	// -----------------------------------------------------------------------

	const results: ResultItem[] = useMemo(() => {
		if (!isSearching) {
			return buildNavResults(query, navItems);
		}

		const items: ResultItem[] = [];

		if (unifiedSearchData?.books && unifiedSearchData.books.length > 0) {
			items.push(...buildBookResults(unifiedSearchData.books));
		}

		if (unifiedSearchData?.users && unifiedSearchData.users.length > 0) {
			items.push(...buildUserResults(unifiedSearchData.users));
		}

		if (
			unifiedSearchData?.libraries &&
			unifiedSearchData.libraries.length > 0
		) {
			items.push(...buildLibraryResults(unifiedSearchData.libraries));
		}

		return items;
	}, [isSearching, query, unifiedSearchData, navItems]);

	const grouped = useMemo(() => groupByCategory(results), [results]);

	// -----------------------------------------------------------------------
	// Navigation
	// -----------------------------------------------------------------------

	const navigateToResult = useCallback(
		(item: ResultItem) => {
			setOpen(false);
			setQuery("");
			setSelectedIndex(0);
			// biome-ignore lint/suspicious/noExplicitAny: Next.js 16 typed routing doesn't support dynamic strings
			router.push(getResultHref(item) as any);
		},
		[router]
	);

	// -----------------------------------------------------------------------
	// Keyboard shortcuts
	// -----------------------------------------------------------------------

	useEventListener("keydown", (e: KeyboardEvent) => {
		if ((e.ctrlKey || e.metaKey) && e.key === "f") {
			e.preventDefault();
			setOpen((prev) => !prev);
		}
	});

	useEffect(() => {
		if (open) {
			setQuery("");
			setSelectedIndex(0);
			setTimeout(() => inputRef.current?.focus(), 0);
		}
	}, [open]);

	const handleQueryChange = (value: string) => {
		setQuery(value);
		setSelectedIndex(0);
	};

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (results.length === 0) {
			return;
		}

		if (e.key === "ArrowDown") {
			e.preventDefault();
			setSelectedIndex((i) => (i + 1) % results.length);
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setSelectedIndex((i) => (i - 1 + results.length) % results.length);
		} else if (e.key === "Enter" && results[selectedIndex]) {
			e.preventDefault();
			navigateToResult(results[selectedIndex]);
		}
	};

	// Scroll selected item into view
	useEffect(() => {
		if (!listRef.current) {
			return;
		}
		const buttons = listRef.current.querySelectorAll("[data-supernav-item]");
		const el = buttons[selectedIndex] as HTMLElement | undefined;
		el?.scrollIntoView({ block: "nearest" });
	}, [selectedIndex]);

	// -----------------------------------------------------------------------
	// Render
	// -----------------------------------------------------------------------

	const totalResults = results.length;
	let flatIndex = 0;

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogContent
				className="top-[35%] gap-0 overflow-hidden p-0 sm:max-w-md"
				showCloseButton={false}
			>
				<DialogTitle className="sr-only">Super Navigation</DialogTitle>
				<DialogDescription className="sr-only">
					Search and navigate to any page or entity in the app
				</DialogDescription>

				{/* Search input */}
				<div className="flex items-center gap-2 border-border border-b px-3 py-2.5">
					{isFetching ? (
						<Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
					) : (
						<Search className="h-4 w-4 shrink-0 text-muted-foreground" />
					)}
					<input
						className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
						onChange={(e) => handleQueryChange(e.target.value)}
						onKeyDown={handleKeyDown}
						placeholder="Search pages, books, users, libraries..."
						ref={inputRef}
						type="text"
						value={query}
					/>
					<kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground">
						esc
					</kbd>
				</div>

				{/* Results list */}
				<div
					className="max-h-72 overflow-y-auto overscroll-contain p-1.5"
					ref={listRef}
				>
					{totalResults === 0 && !isFetching && (
						<div className="px-3 py-8 text-center text-muted-foreground text-sm">
							{isSearching
								? `No results for "${debouncedQuery}"`
								: "No results found"}
						</div>
					)}

					{totalResults === 0 && isFetching && (
						<div className="flex items-center justify-center gap-2 px-3 py-8 text-muted-foreground text-sm">
							<Loader2 className="h-4 w-4 animate-spin" />
							Searching...
						</div>
					)}

					{[...grouped.entries()].map(([category, items]) => (
						<div key={category}>
							<div className="px-2 pt-2 pb-1 font-medium text-[10px] text-muted-foreground uppercase tracking-wider">
								{category}
							</div>
							{items.map((item) => {
								const currentIndex = flatIndex;
								flatIndex++;
								return (
									<ResultRow
										isSelected={currentIndex === selectedIndex}
										item={item}
										key={getResultKey(item)}
										onMouseEnter={() => setSelectedIndex(currentIndex)}
										onSelect={() => navigateToResult(item)}
									/>
								);
							})}
						</div>
					))}
				</div>

				{/* Footer */}
				<div className="flex items-center justify-between border-border border-t px-3 py-2">
					<div className="flex items-center gap-2 text-[10px] text-muted-foreground">
						<span className="flex items-center gap-1">
							<kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono">
								&uarr;
							</kbd>
							<kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono">
								&darr;
							</kbd>
							navigate
						</span>
						<span className="flex items-center gap-1">
							<kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono">
								enter
							</kbd>
							go
						</span>
					</div>
					<span className="text-[10px] text-muted-foreground">
						{totalResults} result{totalResults === 1 ? "" : "s"}
					</span>
				</div>
			</DialogContent>
		</Dialog>
	);
}
