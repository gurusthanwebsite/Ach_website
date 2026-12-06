// CENTRALIZED GALLERY DATA — GURUSTHAN ARUNACHALAM
// Local high-definition authentic and curated spiritual photography

export interface GalleryItem {
  id: string;
  title: string;
  category: "all" | "gurusthan" | "pyramid" | "meditation" | "annadanam" | "events" | "arunachala";
  categoryLabel: string;
  image: string;
  caption: string;
}

export const galleryCategories = [
  { id: "all", label: "All Moments" },
  { id: "arunachala", label: "Arunachala" },
  { id: "pyramid", label: "The Pyramid" },
  { id: "meditation", label: "Meditation" },
  { id: "annadanam", label: "Guruprasadam Seva" },
  { id: "events", label: "Spiritual Events" },
  { id: "gurusthan", label: "Sanctuary Life" }
];

export const galleryItems: GalleryItem[] = [
  {
    id: "g1",
    title: "Sunrise Over Holy Mount Arunachala",
    category: "arunachala",
    categoryLabel: "Arunachala",
    image: "/images/arunachala/arunachala-mountain-dawn.jpg",
    caption: "The sacred hill of Arunachala illuminated by the gentle golden light of dawn."
  },
  {
    id: "g2",
    title: "Silent Meditation in the Hall",
    category: "meditation",
    categoryLabel: "Meditation",
    image: "/images/arunachala/meditation-stillness.jpg",
    caption: "Seekers immersed in natural breath awareness (Anapanasati) within the peaceful sanctuary."
  },
  {
    id: "g3",
    title: "The Divine Step at Arunachala",
    category: "gurusthan",
    categoryLabel: "Sanctuary Life",
    image: "/images/hero/divine-shiva-foot.jpg",
    caption: "The sacred footprint of Lord Shiva stepping onto ancient granite temple floor at dawn."
  },
  {
    id: "g4",
    title: "Sacred Temple Gopuram at Sunrise",
    category: "arunachala",
    categoryLabel: "Arunachala",
    image: "/images/arunachala/sacred-temple-dawn.jpg",
    caption: "Ancient Dravidian temple gopuram illuminated by early morning dawn rays."
  },
  {
    id: "g5",
    title: "Pyramid Geometry & Sacred Space",
    category: "pyramid",
    categoryLabel: "The Pyramid",
    image: "/images/arunachala/pyramid-sacred-hall.jpg",
    caption: "The quiet interior of the meditation pyramid fostering stillness and concentration."
  },
  {
    id: "g6",
    title: "Guruprasadam Served with Reverence",
    category: "annadanam",
    categoryLabel: "Guruprasadam Seva",
    image: "/images/arunachala/guruprasadam-annadanam.jpg",
    caption: "Simple, nourishing vegetarian food prepared and served with loving gratitude."
  }
];
