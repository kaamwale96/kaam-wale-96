import hi from "./hi.json";

// Baad me English jodne par yahan language switch aayega
export const t = (key) => hi[key] ?? key;