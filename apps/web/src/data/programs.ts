// CENTRALIZED PROGRAMS & RETREATS DATA — GURUSTHAN ARUNACHALAM
// IMPORTANT: Event dates, schedules, and registration details are demo placeholders for design reference.
// DO NOT PRESENT UNCONFIRMED DATES AS OFFICIAL INVITATIONS.

export interface ProgramItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  detailedDescription?: string[];
  scheduleBadge: string;
  isRegular?: boolean;
  isUpcoming?: boolean;
  image: string;
  highlights: string[];
  duration?: string;
}

export const programsData: ProgramItem[] = [
  {
    id: "daily-meditation",
    title: "Daily Meditation & Silence",
    subtitle: "Everyday Sadhana in the Pyramid",
    description: "Open daily for seekers to sit in quiet contemplation, natural breath awareness, and personal meditation.",
    scheduleBadge: "Daily • Free & Open to All",
    isRegular: true,
    image: "/images/arunachala/sacred-temple-dawn.jpg",
    highlights: [
      "Open access to the Pyramid Meditation hall",
      "Peaceful vibration conducive to deep introspection",
      "Beginners receive simple guidance on Anapanasati",
      "No fees, dogmas or prerequisites"
    ]
  },
  {
    id: "11-day-mouna-dhyana",
    title: "11-Day Mouna Dhyana Deeksha",
    subtitle: "An Immersion into Profound Silence",
    description: "A disciplined retreat focused on complete silence (mounam), intensive breath awareness, and disengagement from sensory distractions.",
    scheduleBadge: "Periodic Intensive • Registration Required (Demo)",
    isUpcoming: true,
    image: "/images/arunachala/arunachala-sunset-final.jpg",
    highlights: [
      "Total observation of noble silence (Mounam)",
      "Daily guided & unguided pyramid sittings",
      "Pure vegetarian simple satvik guruprasadam",
      "Inner renewal at the foot of holy Arunachala"
    ]
  },
  {
    id: "maha-mouna-dhyana-kumbh",
    title: "Maha Mouna Dhyana Kumbh",
    subtitle: "A Grand Spiritual Gathering of Silence",
    description: "A transformative assembly of dedicated meditators and masters gathered together in collective silence and high vibrational energy.",
    scheduleBadge: "Special Annual Gathering • Details TBA (Demo)",
    isUpcoming: true,
    image: "/images/arunachala/retreat-gathering.jpg",
    highlights: [
      "Collective group consciousness in intense stillness",
      "Spiritual wisdom sessions and silent contemplation",
      "Grand Annadanam service to thousands of seekers",
      "Deep sacred connection with Arunachala Shiva"
    ]
  },
  {
    id: "pournami-meditation",
    title: "Pournami (Full Moon) Meditation",
    subtitle: "Harnessing Lunar Serenity on Girivalam",
    description: "Special extended pyramid sittings aligned with the potent energy of the full moon night as pilgrims circumambulate holy Arunachala.",
    scheduleBadge: "Every Full Moon Night • Open to All",
    isRegular: true,
    image: "/images/arunachala/arunachala-mountain-dawn.jpg",
    highlights: [
      "All-night pyramid meditation opportunity",
      "Support and water service for Girivalam pilgrims",
      "Harmonious flute and peaceful meditative resonance",
      "Continuous Guruprasadam distribution"
    ]
  },
  {
    id: "spiritual-gatherings",
    title: "Special Spiritual Gatherings & Workshops",
    subtitle: "Wisdom of Breath & Plant-Based Living",
    description: "Occasional guest master sessions, vegetarian awareness workshops, and spiritual science discussions.",
    scheduleBadge: "Periodic Events • Announced Seasonally (Demo)",
    image: "/images/arunachala/pyramid-sacred-hall.jpg",
    highlights: [
      "Teachings of Brahmarshi Patriji & Sri Ramana",
      "Holistic vegetarianism & compassion toward animals",
      "Meditation techniques for youth and elders alike",
      "Interactive Q&A on spiritual sadhana"
    ]
  }
];
