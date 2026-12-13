import { eveChannel } from "eve/channels/eve";
import { localDev, vercelOidc } from "eve/channels/auth";

/**
 * Rute HTTP agen tertutup: hanya token OIDC Vercel proyek ini (TUI `eve remote
 * connect`, subagen, runtime) dan `eve dev` lokal. Tidak ada akses anonim.
 */
export default eveChannel({
  auth: [vercelOidc(), localDev()],
});
