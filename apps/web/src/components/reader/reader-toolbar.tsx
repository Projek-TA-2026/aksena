"use client";

import {
	Bookmark,
	BookmarkCheck,
	ChevronLeft,
	ChevronRight,
	Maximize,
	Minimize,
	Moon,
	Sun,
	Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import type { ReaderTheme, ReaderToolbarProps } from "./reader-types";

const THEME_CONFIG: Record<
	ReaderTheme,
	{ label: string; icon: React.ReactNode }
> = {
	light: { label: "Light", icon: <Sun className="size-4" /> },
	dark: { label: "Dark", icon: <Moon className="size-4" /> },
	sepia: { label: "Sepia", icon: <Sun className="size-4" /> },
};

const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24];

export function ReaderToolbar({
	title,
	author,
	state,
	bookmarks,
	onFontSizeChange,
	onThemeChange,
	onToggleFullscreen,
	onBookmarkToggle,
	onPageChange,
}: ReaderToolbarProps) {
	const isBookmarked =
		bookmarks.length > 0 &&
		bookmarks.some((b) => b.cfi === String(state.currentPage));

	const cycleTheme = () => {
		const themes: ReaderTheme[] = ["light", "dark", "sepia"];
		const nextIndex = (themes.indexOf(state.theme) + 1) % themes.length;
		onThemeChange(themes[nextIndex]);
	};

	return (
		<div
			className={cn(
				"fixed top-0 right-0 left-0 z-50 flex items-center gap-2 border-b px-4 py-2 backdrop-blur-sm",
				state.theme === "dark" && "border-border/50 bg-background/90",
				state.theme === "light" && "border-border/50 bg-white/90",
				state.theme === "sepia" && "border-amber-200/50 bg-amber-50/90"
			)}
		>
			<div className="flex min-w-0 flex-1 items-center gap-2">
				<Button
					onClick={() => window.history.back()}
					size="icon-sm"
					variant="ghost"
				>
					<ChevronLeft className="size-4" />
				</Button>
				<div className="min-w-0 flex-1">
					<p className="truncate font-medium text-sm">{title}</p>
					<p className="truncate text-muted-foreground text-xs">{author}</p>
				</div>
			</div>

			<div className="flex items-center gap-1">
				<Button
					disabled={state.currentPage <= 1}
					onClick={() => onPageChange(state.currentPage - 1)}
					size="icon-sm"
					variant="ghost"
				>
					<ChevronLeft className="size-3.5" />
				</Button>

				<span className="min-w-[5rem] text-center text-xs tabular-nums">
					{state.currentPage} / {state.totalPages || "—"}
				</span>

				<Button
					disabled={state.currentPage >= state.totalPages}
					onClick={() => onPageChange(state.currentPage + 1)}
					size="icon-sm"
					variant="ghost"
				>
					<ChevronRight className="size-3.5" />
				</Button>
			</div>

			<div className="flex items-center gap-1">
				<div className="flex items-center gap-2 px-2">
					<Type className="size-3.5 text-muted-foreground" />
					<Slider
						className="w-20"
						max={FONT_SIZES.at(-1)}
						min={FONT_SIZES[0]}
						onValueChange={([v]) => onFontSizeChange(v)}
						step={2}
						value={[state.fontSize]}
					/>
				</div>

				<Button onClick={cycleTheme} size="icon-sm" variant="ghost">
					{THEME_CONFIG[state.theme].icon}
				</Button>

				<Button onClick={onBookmarkToggle} size="icon-sm" variant="ghost">
					{isBookmarked ? (
						<BookmarkCheck className="size-4 text-primary" />
					) : (
						<Bookmark className="size-4" />
					)}
				</Button>

				<Button onClick={onToggleFullscreen} size="icon-sm" variant="ghost">
					{state.isFullscreen ? (
						<Minimize className="size-4" />
					) : (
						<Maximize className="size-4" />
					)}
				</Button>
			</div>
		</div>
	);
}
