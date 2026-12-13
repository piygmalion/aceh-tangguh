import { connectGitHubCredentials } from "@vercel/connect/eve";

import { konektorGitHub } from "./konfigurasi";

/**
 * Kredensial GitHub App penjaga lewat Vercel Connect. Kanal GitHub dan
 * panggilan REST milik agen memakai sumber token yang sama, jadi tidak ada
 * private key atau webhook secret di proyek ini.
 */
export const kredensialGitHub = connectGitHubCredentials(konektorGitHub());
