// Ask the image host for a picture at the size it is shown, in a modern format, instead of the
// original upload (often several MB). Cloudinary and Unsplash resize on their side; any other
// address comes back unchanged.
export function sized(url: string | undefined | null, width: number): string {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    // Leave links that already carry a transformation alone
    if (/\/upload\/(?:[a-z]{1,2}_[^/]+,?)+\//.test(url)) return url;
    return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  if (url.includes('images.unsplash.com')) {
    try {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      if (!u.searchParams.has('q')) u.searchParams.set('q', '75');
      u.searchParams.set('auto', 'format');
      return u.toString();
    } catch { return url; }
  }
  return url;
}
