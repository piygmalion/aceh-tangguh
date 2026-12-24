import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    rules: {
      // shortcut: aturan baru eslint-plugin-react-hooks 7 (datang bersama Next 16)
      // menandai 49 pola lama yang berjalan baik (tersisa 47). Diturunkan ke peringatan agar
      // upgrade tidak ikut merombak komponen; naikkan ke error setelah dirapikan.
      // Pagar: `npm run lint` memakai --max-warnings 51 (47 di sini + 4
      // no-img-element), jadi jumlahnya tidak bisa bertambah. Turunkan angka itu
      // setiap kali ada komponen yang dirapikan.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);
