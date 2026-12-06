// CENTRALIZED MEDITATION PRACTICES DATA — GURUSTHAN ARUNACHALAM
// Philosophy and practical guidelines for Anapanasati, Mouna, and Group Stillness

export interface PracticeDetail {
  id: string;
  title: string;
  subtitle: string;
  shortDesc: string;
  fullDesc: string;
  steps: string[];
  benefits: string[];
  quote: string;
  quoteAuthor: string;
  image: string;
}

export const meditationPractices: PracticeDetail[] = [
  {
    id: "anapanasati",
    title: "Anapanasati Meditation",
    subtitle: "Mindfulness of the Natural Breath",
    shortDesc: "A timeless, simple, and profound practice centred entirely on gentle awareness of the natural incoming and outgoing breath.",
    fullDesc: "Anapanasati is an ancient Pali term where 'Ana' means inhalation, 'Apana' means exhalation, and 'Sati' means mindfulness or unbroken awareness. As taught by Gautama Buddha and championed by Brahmarshi Patriji, Anapanasati requires no mantras, no visualisations, and no breath manipulation. One sits comfortably, closes the eyes, and quietly witnesses the natural, effortless flow of breath.",
    steps: [
      "Sit in a comfortable posture with spine relaxed and naturally upright.",
      "Clasp your fingers gently and cross your feet to conserve pranic energy.",
      "Close your eyes softly and let go of all physical tension.",
      "Observe only your natural, normal, organic breath—neither forceful nor controlled.",
      "Whenever thoughts arise, calmly return awareness to the breath at the nostrils."
    ],
    benefits: [
      "Calms mental chattering and brings the mind into a zero-thought state (Nirvichara).",
      "Activates the natural healing energies of the body.",
      "Enhances clarity, patience, compassion, and emotional resilience.",
      "Deepens intuitive understanding and self-realization."
    ],
    quote: "When breath becomes your only companion, the mind dissolves into pure stillness.",
    quoteAuthor: "Brahmarshi Pitamaha Patriji",
    image: "/images/arunachala/meditation-stillness.jpg"
  },
  {
    id: "mouna-dhyanam",
    title: "Mouna Dhyanam",
    subtitle: "The Sacred Power of Silence",
    shortDesc: "An invitation to retreat from external speech and social stimulation to awaken the vibrant stillness within.",
    fullDesc: "Mouna is not mere abstinence from verbal communication; it is a conscious journey towards mental quietude. In the presence of Mount Arunachala—the embodiment of silent Guru Dakshinamurthy and Bhagavan Ramana Maharshi—mouna becomes a sacred fire that burns away mental restlessness. At Gurusthan, seekers are encouraged to embrace silence during their stay to conserve energy and listen to the soul.",
    steps: [
      "Refrain from speech, mobile usage, texting, and non-verbal gestures.",
      "Engage your senses gently with nature, walking, or resting in the pyramid.",
      "Observe inner thoughts without judging, reacting, or clinging to them.",
      "Allow the mind to slow down until silence shifts from a practice to your natural state."
    ],
    benefits: [
      "Conserves enormous vital prana normally dissipated through unnecessary speech.",
      "Cultivates profound mental clarity and deep emotional equanimity.",
      "Awakens sensitivity to the subtle spiritual presence of Arunachala.",
      "Leads naturally to spontaneous peace and freedom from anxiety."
    ],
    quote: "Silence is ever-speaking; it is the perennial flow of language.",
    quoteAuthor: "Bhagavan Sri Ramana Maharshi",
    image: "/images/arunachala/mouna-dhyanam.jpg"
  },
  {
    id: "group-meditation",
    title: "Group Meditation in Pyramid",
    subtitle: "Synchronized Collective Consciousness",
    shortDesc: "A shared sanctuary where individual efforts merge into a unified field of deep peace and collective silence.",
    fullDesc: "When multiple seekers meditate together in silence within the sacred geometry of a pyramid, individual energies harmonize into an expansive collective vortex. Beginners often find that meditating in a dedicated group environment helps transcend restlessness quickly, while experienced practitioners touch deeper layers of transcendental quietude.",
    steps: [
      "Enter the pyramid hall quietly, removing footwear and turning off electronic devices.",
      "Find a quiet meditation cushion or chair that allows steady posture.",
      "Join the shared field of silence without interacting with fellow meditators.",
      "Remain seated for the duration of the session, bathing in collective stillness."
    ],
    benefits: [
      "Multiplies the depth of meditation through shared intentional silence.",
      "Helps beginners cross the threshold of initial mental restlessness effortlessly.",
      "Fosters a deep spiritual fellowship rooted in oneness and respect.",
      "Enriches the physical space with enduring sacred vibrations."
    ],
    quote: "Together in silence, seekers create a bridge between the earth and the infinite.",
    quoteAuthor: "Gurusthan Philosophy",
    image: "/images/arunachala/pyramid-sacred-hall.jpg"
  }
];

export const beginnerTips = [
  {
    title: "No Special Posture Required",
    desc: "You do not need complicated yogic postures. Sit comfortably on a cushion or a chair with an erect, relaxed back."
  },
  {
    title: "Thoughts are Natural",
    desc: "Do not fight thoughts or judge yourself for having them. Simply witness them like clouds and return gently to your breath."
  },
  {
    title: "Consistency Over Duration",
    desc: "A focused sitting of 20 to 30 minutes every day creates greater lasting transformation than irregular long sittings."
  },
  {
    title: "No Chanting, No Visualization",
    desc: "Anapanasati is pure awareness of what already is: your living breath. Leave all techniques aside and simply breathe."
  }
];
