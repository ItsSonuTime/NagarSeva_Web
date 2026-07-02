export const CATEGORIES = [
  { value: "pothole", label: "Pothole", department: "Public Works Department", color: "#b91c1c", contact: "1800-180-2468", altContact: "011-23392222" },
  { value: "garbage", label: "Garbage Dump", department: "Sanitation Department", color: "#65a30d", contact: "1800-180-2468", altContact: "011-23392222" },
  { value: "streetlight", label: "Broken Streetlight", department: "Electricity Board", color: "#ca8a04", contact: "1912", altContact: "011-23370555" },
  { value: "water_leak", label: "Water Leak", department: "Water Supply Department", color: "#0284c7", contact: "1800-180-2468", altContact: "011-23364444" },
  { value: "sewage", label: "Sewage Overflow", department: "Water Supply Department", color: "#7c3aed", contact: "1800-180-2468", altContact: "011-23364444" },
  { value: "traffic", label: "Traffic Signal", department: "Traffic Police", color: "#ea580c", contact: "100", altContact: "011-23370555" },
  { value: "other", label: "Other", department: "Municipal Corporation", color: "#475569", contact: "1800-180-2468", altContact: "011-23392222" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];

export const STATUSES = [
  { value: "reported", label: "Reported", tone: "warning" },
  { value: "in_progress", label: "In Progress", tone: "info" },
  { value: "resolved", label: "Resolved", tone: "success" },
] as const;

export function categoryInfo(v: string) {
  return CATEGORIES.find((c) => c.value === v) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function departmentFor(category: string) {
  return categoryInfo(category).department;
}

export const INDIAN_CITIES = [
  "Delhi", "Mumbai", "Bengaluru", "Kolkata", "Chennai",
  "Hyderabad", "Pune", "Jaipur", "Ahmedabad", "Lucknow",
];
