"use client"

import { usePathname } from "next/navigation";
import Footer from "./footer";

const ConditionalFooter = () => {
  const pathname = usePathname();

  // Normalize pathname by stripping the locale prefix if present (e.g. /en, /fr, /ar)
  const normalizedPath = pathname?.replace(/^\/[a-zA-Z]{2}(-[a-zA-Z]{2})?(?=\/|$)/, '') || pathname;

  const hideFooter = normalizedPath?.startsWith('/auth/') ||
    normalizedPath?.startsWith('/dashboard') ||
    normalizedPath?.startsWith('/onboarding');

  if (hideFooter) {
    return null;
  }

  return <Footer />;
};

export default ConditionalFooter;
