import type { LucideIcon } from "lucide-react";

export interface NavItem {
	name: string;
	href: string;
	icon: LucideIcon;
	description: string;
	category: string;
}

export interface NavResult {
	type: "nav";
	data: NavItem;
	category: string;
}

export interface UserResult {
	type: "user";
	id: string;
	name: string;
	image: string | null;
	bio: string | null;
	category: "Users";
}

export interface BookResult {
	type: "book";
	id: string;
	title: string;
	authors: string[];
	coverUrl: string | null;
	averageRating: number | null;
	category: "Books";
}

export interface LibraryResult {
	type: "library";
	id: string;
	name: string;
	city: string | null;
	province: string | null;
	type_: string;
	rating: number | null;
	category: "Libraries";
}

export type ResultItem = NavResult | UserResult | BookResult | LibraryResult;

export interface ResultRowProps<TItem extends ResultItem> {
	item: TItem;
	isSelected: boolean;
	onSelect: () => void;
	onMouseEnter: () => void;
}
