// Any address that isn't a page: the site's own "page not found", with a real 404
import { notFound } from 'next/navigation';

export default function Missing() {
  notFound();
}
