export interface SiteConfig {
  name: string;
  hosts: string[];
  /** Matches the element that wraps one whole post. */
  post: string;
  /** Matches "see more" style toggles inside a post. */
  expand: string[];
}

// Selectors live here because they are the part that breaks when a site
// ships a redesign. Keep every site-specific string in this file.
export const SITES: SiteConfig[] = [
  {
    name: "x",
    hosts: ["x.com", "twitter.com"],
    // X renamed data-testid="tweet", so also accept any article in the main
    // column (timeline, tweet page and profile pages all use one).
    post: 'article[data-testid="tweet"], main article',
    // "Show more" on X is a link to the tweet page, so clicking it navigates
    // away. Nothing to expand here; capture from the tweet's own page for
    // the full text.
    expand: [],
  },
  {
    name: "linkedin",
    hosts: ["www.linkedin.com"],
    // Class names are hashed on the current feed, so match on attributes.
    // Comments inside a post also use role=listitem, hence the componentkey.
    post: [
      '[role="listitem"][componentkey^="update-card"]',
      "div.feed-shared-update-v2",
      '[data-urn^="urn:li:activity:"]',
      '[data-urn^="urn:li:share:"]',
      '[data-urn^="urn:li:ugcPost:"]',
    ].join(","),
    expand: [
      ".feed-shared-inline-show-more-text__see-more-less-toggle",
      "button.see-more",
    ],
  },
];

export function siteForHost(host: string): SiteConfig | undefined {
  return SITES.find((s) => s.hosts.includes(host));
}
