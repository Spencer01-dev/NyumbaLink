import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { brand: { 50:"#effaf7", 600:"#087f5b", 700:"#066649", 900:"#064e3b" } } } },
  plugins: [],
};
export default config;
