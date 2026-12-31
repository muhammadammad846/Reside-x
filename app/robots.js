export default function robots() {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/', '/host/', '/guest/'] },
    ...(site && { sitemap: new URL('/sitemap.xml', site).href }),
  };
}
