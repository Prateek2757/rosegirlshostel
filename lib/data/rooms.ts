export type Room = {
  slug: string;
  name: string;
  tagline: string;
  /** Monthly price in NPR. */
  price: number;
  capacity: number;
  image: string;
  /** Keep the beds in view when portrait photos fill a landscape card. */
  imagePosition?: string;
  popular?: boolean;
  features: string[];
  description: string;
};

export const rooms: Room[] = [
  {
    slug: "single-room",
    name: "Single Room",
    tagline: "Your own private space",
    price: 18000,
    capacity: 1,
    image: "/images/room-single.jpeg",
    imagePosition: "center 75%",
    features: [
      "Private attached bathroom",
      "Study desk & ergonomic chair",
      "Large wardrobe",
      "Daily housekeeping",
      "Hot water 24/7",
      "High-speed WiFi",
    ],
    description:
      "A quiet, private room ideal for medical students and professionals who value focus and personal space. Fully furnished with a comfortable single bed, study desk, and plenty of natural light.",
  },
  {
    slug: "twin-sharing",
    name: "Twin Sharing",
    tagline: "Comfort with a companion",
    price: 13000,
    capacity: 2,
    popular: true,
    image: "/images/room-twin.jpeg",
    imagePosition: "center 85%",
    features: [
      "Two single beds with storage",
      "Individual study desks",
      "Shared attached bathroom",
      "Daily housekeeping",
      "Hot water 24/7",
      "High-speed WiFi",
    ],
    description:
      "Our most popular option — a spacious room shared between two residents, with individual beds, desks and wardrobes. Great balance of affordability and comfort.",
  },
  {
    slug: "triple-sharing",
    name: "Triple Sharing",
    tagline: "Budget-friendly & social",
    price: 10000,
    capacity: 3,
    image: "/images/room-triple.svg",
    features: [
      "Three beds with under-bed storage",
      "Shared study area",
      "Attached bathroom",
      "Daily housekeeping",
      "Hot water 24/7",
      "High-speed WiFi",
    ],
    description:
      "The most affordable way to live comfortably in Kathmandu. Perfect for undergraduate students who enjoy company and want to keep costs low without compromising on cleanliness or safety.",
  },
  {
    slug: "four-sharing",
    name: "Four Sharing",
    tagline: "Four-person room with an attached washroom",
    price: 25000,
    capacity: 4,
    image: "/images/room-four.svg",
    features: [
      "Four beds with mattresses",
      "Private balcony with city view",
      "Attached washroom",
      "High-speed WiFi",
      "Priority housekeeping",
    ],
    description:
      "A room shared by four residents, with four beds and an attached washroom. A comfortable shared space for students and working professionals.",
  },
];

export const getRoom = (slug: string) => rooms.find((r) => r.slug === slug);

export const formatNpr = (amount: number) =>
  `Rs. ${amount.toLocaleString("en-IN")}`;
