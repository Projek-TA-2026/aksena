"use client";

import { useCallback, useState } from "react";
import { EpubReader } from "./epub-reader";
import { PdfReader } from "./pdf-reader";
import { ReaderToolbar } from "./reader-toolbar";
import type { Bookmark, ReaderState, ReaderTheme } from "./reader-types";

type EFileType = "EPUB" | "PDF";

interface EbookData {
	title: string;
	author: string;
	fileType: EFileType;
	fileUrl: string;
}

interface EbookReaderProps {
	ebook: EbookData;
	initialPage?: number;
}

interface NavHandlers {
	next: () => void;
	prev: () => void;
	goToPage: (page: number) => void;
	toggleBookmark: () => void;
}

function createNoopNav(): NavHandlers {
	const noop = () => {
		return;
	};
	return {
		next: noop,
		prev: noop,
		goToPage: noop as (page: number) => void,
		toggleBookmark: noop,
	};
}

export function EbookReader({ ebook, initialPage }: EbookReaderProps) {
	const [readerState, setReaderState] = useState<ReaderState>({
		fontSize: 16,
		theme: "light",
		isFullscreen: false,
		currentPage: initialPage ?? 1,
		totalPages: 0,
		progress: 0,
	});

	const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
	const [navHandlers, setNavHandlers] = useState<NavHandlers>(createNoopNav);

	const handleStateChange = useCallback((partial: Partial<ReaderState>) => {
		setReaderState((prev) => ({ ...prev, ...partial }));
	}, []);

	const handleBookmark = useCallback((cfi: string) => {
		setBookmarks((prev) => {
			const existing = prev.find((b) => b.cfi === cfi);
			if (existing) {
				return prev.filter((b) => b.cfi !== cfi);
			}
			return [
				...prev,
				{
					id: crypto.randomUUID(),
					cfi,
					label: `Bookmark ${prev.length + 1}`,
					createdAt: Date.now(),
				},
			];
		});
	}, []);

	const handleNavigate = useCallback((handlers: NavHandlers) => {
		setNavHandlers(handlers);
	}, []);

	const toggleFullscreen = useCallback(() => {
		setReaderState((prev) => {
			const next = !prev.isFullscreen;
			if (next) {
				document.documentElement.requestFullscreen?.();
			} else {
				document.exitFullscreen?.();
			}
			return { ...prev, isFullscreen: next };
		});
	}, []);

	const readerProps = {
		initialPage: readerState.currentPage,
		bookmarks,
		fontSize: readerState.fontSize,
		theme: readerState.theme,
		onStateChange: handleStateChange,
		onBookmark: handleBookmark,
		onNavigate: handleNavigate,
	};

	return (
		<div className="flex h-svh flex-col" data-reader-theme={readerState.theme}>
			<ReaderToolbar
				author={ebook.author}
				bookmarks={bookmarks}
				fileType={ebook.fileType}
				onBookmarkToggle={navHandlers.toggleBookmark}
				onFontSizeChange={(fontSize) =>
					setReaderState((prev) => ({ ...prev, fontSize }))
				}
				onPageChange={navHandlers.goToPage}
				onThemeChange={(theme: ReaderTheme) =>
					setReaderState((prev) => ({ ...prev, theme }))
				}
				onToggleFullscreen={toggleFullscreen}
				state={readerState}
				title={ebook.title}
			/>

			<div className="flex-1 pt-14">
				{ebook.fileType === "EPUB" ? (
					<EpubReader url={ebook.fileUrl} {...readerProps} />
				) : (
					<PdfReader url={ebook.fileUrl} {...readerProps} />
				)}
			</div>
		</div>
	);
}
