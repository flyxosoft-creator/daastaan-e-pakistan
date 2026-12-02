import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_WEB_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'https://daastaan-e-pakistan.vercel.app';
  const apiBase =
    process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || '';

  const staticPaths = [
    '',
    '/explore',
    '/activities',
    '/blog',
    '/travel-guide',
    '/story',
    '/vision',
    '/safety-guide',
    '/about',
    '/contact',
    '/faq',
    '/terms',
    '/privacy',
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority: path === '' ? 1.0 : 0.8,
  }));

  if (apiBase) {
    try {
      const [citiesRes, pkgsRes, blogRes] = await Promise.all([
        fetch(`${apiBase}/cities`, { next: { revalidate: 3600 } }),
        fetch(`${apiBase}/packages?limit=100`, { next: { revalidate: 3600 } }),
        fetch(`${apiBase}/content/blog`, { next: { revalidate: 3600 } }),
      ]);

      if (citiesRes.ok) {
        const cities = await citiesRes.json().catch(() => []);
        if (Array.isArray(cities)) {
          for (const c of cities) {
            if (c?.slug) {
              entries.push({
                url: `${baseUrl}/explore/${c.slug}`,
                lastModified: new Date(),
                changeFrequency: 'weekly',
                priority: 0.85,
              });
            }
          }
        }
      }

      if (pkgsRes.ok) {
        const pkgs = await pkgsRes.json().catch(() => ({}));
        const items = Array.isArray(pkgs?.packages)
          ? pkgs.packages
          : Array.isArray(pkgs?.items)
            ? pkgs.items
            : [];
        for (const p of items) {
          if (p?.slug) {
            entries.push({
              url: `${baseUrl}/packages/${p.slug}`,
              lastModified: new Date(),
              changeFrequency: 'weekly',
              priority: 0.9,
            });
          }
        }
      }

      if (blogRes.ok) {
        const posts = await blogRes.json().catch(() => []);
        if (Array.isArray(posts)) {
          for (const post of posts) {
            if (post?.slug) {
              entries.push({
                url: `${baseUrl}/blog/${post.slug}`,
                lastModified: post.publishedAt ? new Date(post.publishedAt) : new Date(),
                changeFrequency: 'monthly',
                priority: 0.75,
              });
            }
          }
        }
      }
    } catch {
      // Gracefully keep static URLs if build-time API fetch is unavailable
    }
  }

  return entries;
}
