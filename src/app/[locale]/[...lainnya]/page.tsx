import { notFound } from "next/navigation";

/** Alamat yang tidak cocok dengan rute mana pun jatuh ke `[locale]/not-found.tsx`. */
export default function TangkapSemua() {
  notFound();
}
