// Evergreen background-actor guides now live on ExtraJobs.
// Keep this registry empty so GigDock no longer advertises duplicate guide URLs
// in its sitemap or resources surfaces.

export type Guide = {
  slug: string;
  title: string;
  blurb: string;
};

export const GUIDES: Guide[] = [];

export function guideSlugs(): string[] {
  return [];
}

export function getGuide(_slug: string): Guide | null {
  return null;
}
