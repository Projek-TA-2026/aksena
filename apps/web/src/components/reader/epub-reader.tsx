"use client";

import ePub, { type Book, type Location, type Rendition } from "epubjs";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Bookmark, ReaderState, ReaderTheme } from "./reader-types";

const THEME_STYLES: Record<ReaderTheme, { bg: string; color: string }> = {
	light: { bg: "#ffffff", color: "#1a1a1a" },
	dark: { bg: "#1a1a1a", color: "#e5e5e5" },
	sepia: { bg: "#f4ecd8", color: "#5b4636" },
};

interface EpubLocationInfo {
	start: {
		displayed: { page: number; total: number };
		percentage: number;
		cfi: string;
	};
}

interface EpubReaderProps {
	url: string;
	initialPage: number;
	bookmarks: Bookmark[];
	onStateChange: (state: Partial<ReaderState>) => void;
	onBookmark: (cfi: string) => void;
	fontSize: number;
	theme: ReaderTheme;
	onNavigate: (handlers: {
		next: () => void;
		prev: () => void;
		goToPage: (page: number) => void;
		toggleBookmark: () => void;
	}) => void;
}

export function EpubReader({
	url,
	initialPage,
	onStateChange,
	onBookmark,
	fontSize,
	theme,
	onNavigate,
}: EpubReaderProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const bookRef = useRef<Book | null>(null);
	const renditionRef = useRef<Rendition | null>(null);
	const [isReady, setIsReady] = useState(false);

	useEffect(() => {
		if (!containerRef.current) {
			return;
		}

		const book = ePub(url);
		const rendition = book.renderTo(containerRef.current, {
			width: "100%",
			height: "100%",
			spread: "none",
			flow: "paginated",
		});

		bookRef.current = book;
		renditionRef.current = rendition;

		const ts = THEME_STYLES[theme];
		rendition.themes.default({
			body: {
				"background-color": ts.bg,
				color: ts.color,
				"font-size": `${fontSize}px`,
				"font-family": "Georgia, 'Times New Roman', Times, serif",
				"line-height": "1.8",
				padding: "1.5em",
			},
		});

		rendition.on("relocated", (location: Location) => {
			const loc = location as unknown as EpubLocationInfo;
			onStateChange({
				currentPage: loc.start.displayed.page,
				totalPages: loc.start.displayed.total,
				progress: Math.round(loc.start.percentage * 100),
			});
		});

		rendition.display(initialPage || undefined).then(() => {
			setIsReady(true);
		});

		return () => {
			rendition.destroy();
			book.destroy();
			bookRef.current = null;
			renditionRef.current = null;
			setIsReady(false);
		};
	}, [url, fontSize, theme, onStateChange, initialPage]);

	useEffect(() => {
		const rendition = renditionRef.current;
		if (!rendition) {
			return;
		}

		const ts = THEME_STYLES[theme];
		rendition.themes.default({
			body: {
				"background-color": ts.bg,
				color: ts.color,
				"font-size": `${fontSize}px`,
				"font-family": "Georgia, 'Times New Roman', Times, serif",
				"line-height": "1.8",
				padding: "1.5em",
			},
		});
	}, [fontSize, theme]);

	const goNext = useCallback(() => {
		renditionRef.current?.next();
	}, []);

	const goPrev = useCallback(() => {
		renditionRef.current?.prev();
	}, []);

	const goToPage = useCallback((page: number) => {
		const rendition = renditionRef.current;
		if (!rendition) {
			return;
		}
		const current =
			rendition.currentLocation() as unknown as EpubLocationInfo | null;
		if (current?.start?.displayed?.page === page) {
			return;
		}
		if (page > (current?.start?.displayed?.page ?? 0)) {
			rendition.next();
		} else {
			rendition.prev();
		}
	}, []);

	const toggleBookmark = useCallback(() => {
		const rendition = renditionRef.current;
		if (!rendition) {
			return;
		}
		const location =
			rendition.currentLocation() as unknown as EpubLocationInfo | null;
		if (location?.start?.cfi) {
			onBookmark(location.start.cfi);
		}
	}, [onBookmark]);

	useEffect(() => {
		onNavigate({ next: goNext, prev: goPrev, goToPage, toggleBookmark });
	}, [goNext, goPrev, goToPage, toggleBookmark, onNavigate]);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "ArrowRight" || e.key === "ArrowDown") {
				goNext();
			} else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
				goPrev();
			} else if (e.key === "b" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				toggleBookmark();
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [goNext, goPrev, toggleBookmark]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) {
			return;
		}

		let touchStartX = 0;

		const handleTouchStart = (e: TouchEvent) => {
			touchStartX = e.touches[0].clientX;
		};

		const handleTouchEnd = (e: TouchEvent) => {
			const diff = e.changedTouches[0].clientX - touchStartX;
			if (diff < -50) {
				goNext();
			} else if (diff > 50) {
				goPrev();
			}
		};

		container.addEventListener("touchstart", handleTouchStart);
		container.addEventListener("touchend", handleTouchEnd);

		return () => {
			container.removeEventListener("touchstart", handleTouchStart);
			container.removeEventListener("touchend", handleTouchEnd);
		};
	}, [goNext, goPrev]);

	return (
		<div
			className="h-full w-full"
			ref={containerRef}
			style={{ opacity: isReady ? 1 : 0, transition: "opacity 300ms" }}
		/>
	);
}
