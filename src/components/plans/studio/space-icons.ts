/**
 * One recognisable icon per palette space, so a phone palette is not a row of
 * identical "+" or tree tiles. Every tile also carries a visible caption; the
 * icon only helps the eye find it.
 */
import type { LucideIcon } from "lucide-react";
import {
  Armchair,
  Bath,
  Bed,
  BookOpen,
  CookingPot,
  DoorOpen,
  Droplet,
  Fence,
  Home,
  MoveHorizontal,
  Package,
  Plus,
  Shirt,
  Sofa,
  Sun,
  Umbrella,
  UtensilsCrossed,
} from "lucide-react";

const QUICK_SPACE_ICONS: Record<string, LucideIcon> = {
  bedroom: Bed,
  "toilet-bath": Bath,
  "guest-toilet": Droplet,
  "walk-in-wardrobe": Shirt,
  corridor: MoveHorizontal,
  "ante-room": DoorOpen,
  "living-room": Sofa,
  dining: UtensilsCrossed,
  kitchen: CookingPot,
  store: Package,
  office: BookOpen,
};

const OUTDOOR_SPACE_ICONS: Record<string, LucideIcon> = {
  balcony: Fence,
  veranda: Umbrella,
  sitout: Armchair,
  terrace: Sun,
  porch: Home,
};

/** The icon for a quick space key; a plain "+" for one added later. */
export function quickSpaceIcon(key: string): LucideIcon {
  return QUICK_SPACE_ICONS[key] ?? Plus;
}

/** The icon for an outdoor space type; a plain "+" for one added later. */
export function outdoorSpaceIcon(type: string): LucideIcon {
  return OUTDOOR_SPACE_ICONS[type] ?? Plus;
}
