import {
  GraduationCap,
  Stethoscope,
  Bus,
  UtensilsCrossed,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";

export type NearbyGroup = {
  icon: LucideIcon;
  category: string;
  places: { name: string }[];
};

export const nearbyPlaces: NearbyGroup[] = [
  {
    icon: GraduationCap,
    category: "Colleges & Universities",
    places: [
      { name: "Apex College" },
      { name: "St. Xavier’s College" },
      { name: "The British College" },
      { name: "Islington College" },
      { name: "ISMT College" },
    ],
  },
  {
    icon: Stethoscope,
    category: "Hospitals & Healthcare",
    places: [
      { name: "Venus Hospital" },
      { name: "Everest Hospital" },
      { name: "Swacon International Hospital" },
      { name: "Civil Service Hospital" },
      { name: "Blue Cross Hospital" },
    ],
  },
  {
    icon: Bus,
    category: "Public Transport",
    places: [
      { name: "Maitidevi Chowk / Bus Stop" },
      { name: "Tinkune Bus Stand" },
      { name: "Gaushala Bus Stop" },
    ],
  },
  {
    icon: UtensilsCrossed,
    category: "Cafés & Restaurants",
    places: [
      { name: "Himalayan Java Coffee – New Baneshwor" },
      { name: "Mero Cafe" },
      { name: "Go Foodie Cafe" },
      { name: "The Friends Cafe" },
    ],
  },
  {
    icon: ShoppingBag,
    category: "Shopping & Daily Essentials",
    places: [
      { name: "Bhatbhateni Supermarket – Anamnagar" },
      { name: "Nature Super Market" },
      { name: "New Baneshwor, Maitidevi & Anamnagar shopping areas" },
    ],
  },
];
