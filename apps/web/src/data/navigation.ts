// CENTRALIZED NAVIGATION DATA — GURUSTHAN ARUNACHALAM

export interface NavItem {
  title: string;
  href: string;
  description?: string;
}

// Curated desktop navigation (7 items — spacious, uncluttered, luxury hierarchy)
export const desktopNavLinks: NavItem[] = [
  { title: "About", href: "/about", description: "Our story, inspiration and the vision of Vasudhaika Foundation." },
  { title: "The Pyramid", href: "/the-pyramid", description: "Experience deep meditation within a dedicated pyramid environment." },
  { title: "Meditation", href: "/meditation", description: "Anapanasati, Mouna Dhyanam, and shared silence." },
  { title: "Events", href: "/events", description: "Sacred gatherings, deekshas and meditation retreats." },
  { title: "Seva", href: "/seva", description: "Guruprasadam annadanam and selfless volunteer service." },
  { title: "Gallery", href: "/gallery", description: "Photographic glimpses of stillness, seva, and Arunachala." },
  { title: "Contact", href: "/contact", description: "Reach our volunteers, find our location, and connect." },
];

// Complete mobile menu navigation
export const navigationLinks: NavItem[] = [
  { title: "Home", href: "/" },
  { title: "About Us", href: "/about" },
  { title: "The Pyramid", href: "/the-pyramid" },
  { title: "Meditation Practices", href: "/meditation" },
  { title: "Events & Programmes", href: "/events" },
  { title: "Programs & Retreats", href: "/programs" },
  { title: "Seva & Annadanam", href: "/seva" },
  { title: "Offerings & Seva Samarpanam", href: "/donate" },
  { title: "Visit & Stay", href: "/visit" },
  { title: "Gallery", href: "/gallery" },
  { title: "Contact", href: "/contact" },
  { title: "Gurusthan Connect", href: "/connect" },
];

export const footerQuickLinks = [
  { title: "Home", href: "/" },
  { title: "About Us", href: "/about" },
  { title: "The Pyramid", href: "/the-pyramid" },
  { title: "Meditation Practices", href: "/meditation" },
  { title: "Programs & Retreats", href: "/programs" },
  { title: "Seva & Annadanam", href: "/seva" },
  { title: "Offerings & Seva Samarpanam", href: "/donate" },
  { title: "Visit & Stay", href: "/visit" },
  { title: "Gallery", href: "/gallery" },
  { title: "Contact Us", href: "/contact" },
  { title: "Gurusthan Connect", href: "/connect" },
];
