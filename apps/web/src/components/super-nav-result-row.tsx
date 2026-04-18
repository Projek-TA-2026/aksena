import type {
	BookResult,
	LibraryResult,
	NavResult,
	ResultRowProps,
	UserResult,
} from "./super-nav.types";
import { BookRow } from "./super-nav-book-row";
import { LibraryRow } from "./super-nav-library-row";
import { NavRow } from "./super-nav-nav-row";
import { UserRow } from "./super-nav-user-row";

export function ResultRow({
	item,
	isSelected,
	onSelect,
	onMouseEnter,
}: ResultRowProps<NavResult | BookResult | UserResult | LibraryResult>) {
	const props = { isSelected, onSelect, onMouseEnter };

	switch (item.type) {
		case "nav": {
			return <NavRow item={item} {...props} />;
		}
		case "book": {
			return <BookRow item={item} {...props} />;
		}
		case "user": {
			return <UserRow item={item} {...props} />;
		}
		case "library": {
			return <LibraryRow item={item} {...props} />;
		}
		default: {
			return null;
		}
	}
}
