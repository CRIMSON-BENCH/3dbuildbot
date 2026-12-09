import type { Config } from "tailwindcss";
import { cbPreset } from "@crimson-bench/core/tailwind-preset";

// Crimson Bench canon: the brand palette, fonts, dark mode, and animations come from the
// shared @crimson-bench/core Tailwind preset (BUILD-SPEC §3.1) so all 7 apps stay in lockstep.
// App-specific additions go under theme.extend below.
const config: Config = {
  presets: [cbPreset as unknown as Partial<Config>],
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};
export default config;
