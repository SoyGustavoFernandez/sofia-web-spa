export interface NavLink {
  // Translation key of the screen name
  label: string;
  // Iconify name, such as solar:pill-line-duotone
  icon: string;
  route: string;
  // Shown locked, as something to come; it opens nothing
  soon?: boolean;
}

export interface NavGroup {
  // Translation key of the section title
  caption: string;
  items: readonly NavLink[];
}
