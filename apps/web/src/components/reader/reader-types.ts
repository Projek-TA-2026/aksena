export type ReaderTheme = "light" | "dark" | "sepia";

export interface ReaderState {
	fontSize: number;
	theme: ReaderTheme;
	isFullscreen: boolean;
	currentPage: number;
	totalPages: number;
	progress: number;
}

export interface Bookmark {
	id: string;
	cfi: string;
	label: string;
	createdAt: number;
}

export interface ReaderToolbarProps {
	fileType: "EPUB" | "PDF";
	title: string;
	author: string;
	state: ReaderState;
	bookmarks: Bookmark[];
	onFontSizeChange: (size: number) => void;
	onThemeChange: (theme: ReaderTheme) => void;
	onToggleFullscreen: () => void;
	onBookmarkToggle: () => void;
	onPageChange: (page: number) => void;
}
