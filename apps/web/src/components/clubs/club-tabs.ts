export const CLUB_TAB_VALUES = ["posts", "members", "about"] as const;

export type ClubTab = (typeof CLUB_TAB_VALUES)[number];
