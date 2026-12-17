/** Exact hostel location supplied by the owner. */
const coordinates = { lat: 27.695313, lng: 85.337790 } as const;
const mapQuery = `${coordinates.lat},${coordinates.lng}`;
const plusCode = "M8WQ+44F";

export const site = {
  name: "Rose Girls Hostel",
  shortName: "Rose",
  title: "Girls Hostel in Kathmandu, Mid Baneshwor | Rose Girls Hostel",
  tagline: "A Safe & Comfortable Home for Girls in Kathmandu",
  description:
    "Looking for a girls hostel in Kathmandu? Rose Girls Hostel offers monthly student accommodation in Mid Baneshwor. Ask for current fees, room photos and a visit.",
  url: "https://rosegirlshostel.vercel.app/",
  logo: "/icon.png",
  image: {
    url: "",
    width: 1178,
    height: 904,
    alt: "Rose Girls Hostel exterior in Mid Baneshwor, Kathmandu",
  },
  phone: "+977 9824068785",
  mobile: "+9779824068785",
  whatsapp: "9779824068785",
  email: "hello@rosegirlshostel.com",
  emergencyPhone: "+977 9824902757",
  address: {
    street: "Devkota Sadak",
    region: "Bagmati Province",
    plusCode,
    full: `${plusCode}, Devkota Sadak, Kathmandu, Bagmati Province 44600, Nepal`,
    city: "Kathmandu",
    postalCode: "44600",
    country: "Nepal",
    /** Coordinates used for the map embed and LocalBusiness schema. */
    ...coordinates,
  },
  openingHours: "Sun–Sat: 6:00 AM – 9:00 PM (office), residents 24/7",
  googleRating: 4.8,
  reviewCount: 168,
  social: {
    facebook: "https://www.facebook.com/profile.php?id=61593075113935",
    instagram: "https://www.instagram.com/rose.girls.hostel",
    tiktok: "https://www.tiktok.com/@rose.girls.hostel?_r=1&_t=ZS-9C8JeQCZWuF",
    youtube: "https://youtube.com/@rosegirlshostel",
  },
  mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`,
  directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`,
  mapEmbedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=17&output=embed`,
  /** Embed works without an API key. */
  mapEmbedFallback: `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=17&output=embed`,
} as const;

export const heroStats = [
  { value: 200, suffix: "+", label: "Happy Residents" },
  { value: 24, suffix: "/7", label: "Security & Support" },
  { value: 100, suffix: " Mbps", label: "High-Speed Wi-Fi" },
  { value: 3, suffix: " Meals", label: "Healthy Food Daily" },
] as const;

export type NavLink = { label: string; href: string };

export const navLinks: NavLink[] = [
  { label: "Home", href: "/" },
  { label: "Rooms", href: "/rooms" },
  { label: "Facilities", href: "/facilities" },
  { label: "Gallery", href: "/gallery" },
  { label: "Food", href: "/food" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const footerLinks: { title: string; links: NavLink[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Rooms & Pricing", href: "/rooms" },
      { label: "Facilities", href: "/facilities" },
      { label: "Gallery", href: "/gallery" },
      { label: "Food Menu", href: "/food" },
      { label: "About Us", href: "/about" },
    ],
  },
  {
    title: "Residents",
    links: [
      { label: "Student Admission Form", href: "/apply" },
      { label: "Book a Room", href: "/book" },
      { label: "Hostel Rules", href: "/rules" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  },
];
