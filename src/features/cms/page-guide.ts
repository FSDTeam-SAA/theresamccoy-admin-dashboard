/**
 * Which CMS sections the public website reads on each page, so admins can add
 * them without knowing the section keys. Keep in sync with the website's
 * `docs/cms-content-keys.md`.
 */
export type GuideItem = {
  title: string;
  description?: string;
  linkUrl?: string;
};

export type SectionGuide = {
  key: string;
  label: string;
  help: string;
  /** Items pre-filled when the section is added (e.g. one per social platform). */
  items?: GuideItem[];
};

const hero = (where: string): SectionGuide => ({
  key: "hero",
  label: "Hero",
  help: `Heading (title) and intro text (description) at the top of the ${where}. Optional image link replaces the hero image.`,
});

export const PAGE_GUIDE: Record<string, SectionGuide[]> = {
  home: [
    hero("home page"),
    {
      key: "faq",
      label: "FAQ (fallback)",
      help: "Used only while the FAQ page has no questions. Item title = question, description = answer.",
    },
  ],
  about: [
    hero("About page"),
    {
      key: "story",
      label: "Our story",
      help: "Title = heading; description = the story text (Markdown).",
    },
    {
      key: "stats",
      label: "Figures",
      help: "Up to 4 items: title = the figure (e.g. 4,800+), description = what it counts.",
    },
    {
      key: "mission",
      label: "Mission",
      help: "Title = heading; description = the mission (Markdown).",
    },
    {
      key: "vision",
      label: "Vision",
      help: "Title = heading; description = the vision (Markdown).",
    },
    {
      key: "values",
      label: "Values",
      help: "Title = heading; each item is one value (title + description).",
    },
  ],
  training: [hero("Training page")],
  apply: [hero("Apply page")],
  contact: [
    hero("Contact page"),
    {
      key: "details",
      label: "Contact details",
      help: "Shown on the contact page and in the footer of every page. Leave a value empty to hide that line.",
      items: [
        { title: "Email", description: "" },
        { title: "Phone", description: "" },
        { title: "Address", description: "" },
      ],
    },
    {
      key: "social",
      label: "Social media",
      help: "Footer and contact-page icons. Put each profile's https:// address in Link; platforms without a link are hidden.",
      items: ["Facebook", "X", "Instagram", "LinkedIn", "YouTube"].map(
        (title) => ({ title }),
      ),
    },
  ],
  services: [
    {
      key: "services",
      label: "Services",
      help: "Title and intro of the Services page; each item is one service (title + description).",
    },
  ],
  faq: [
    {
      key: "faq",
      label: "Questions",
      help: "The FAQ page and the FAQ blocks on the home, contact and profile pages. Item title = question, description = answer.",
    },
  ],
  privacy: [
    {
      key: "body",
      label: "Privacy Policy",
      help: "Title = page heading; description = the full policy in Markdown.",
    },
  ],
  terms: [
    {
      key: "body",
      label: "Terms of Service",
      help: "Title = page heading; description = the full terms in Markdown.",
    },
  ],
};
