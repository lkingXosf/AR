import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";

import type { MenuSourceContent } from "@/lib/ai";

import { isFetchableUrl, isPublicAddress } from "./network";

/**
 * Source « page web » : récupère la page côté serveur avec protection SSRF, puis envoie son
 * texte à Claude. Le contrôle de l'adresse IP est fait AU MOMENT DE LA CONNEXION (option
 * `lookup` du socket) : un nom de domaine qui change d'adresse entre la validation et la
 * connexion (DNS rebinding) ne peut pas atteindre le réseau interne.
 */
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const MAX_TEXT_CHARS = 100_000;

export class UrlSourceError extends Error {
  constructor(readonly code: "URL_BLOCKED" | "URL_UNREACHABLE" | "URL_NOT_HTML" | "URL_TOO_LARGE") {
    super(`Page inaccessible (${code})`);
    this.name = "UrlSourceError";
  }
}

/** Résolution DNS qui refuse toute adresse non publique. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const list = (Array.isArray(addresses) ? addresses : [addresses]) as LookupAddress[];
    const blocked = list.find((entry) => !isPublicAddress(entry.address));
    if (blocked || list.length === 0) {
      return callback(new UrlSourceError("URL_BLOCKED"), "", 0);
    }
    if (options.all)
      return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0]!.address, list[0]!.family);
  });
};

function request(
  url: URL,
): Promise<{ status: number; location?: string; type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
        headers: {
          "User-Agent": "ARMenuImport/1.0 (+menu import)",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            req.destroy(new UrlSourceError("URL_TOO_LARGE"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            location: res.headers.location,
            type: String(res.headers["content-type"] ?? ""),
            body: Buffer.concat(chunks),
          }),
        );
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new UrlSourceError("URL_UNREACHABLE")));
    req.on("error", (error) =>
      reject(error instanceof UrlSourceError ? error : new UrlSourceError("URL_UNREACHABLE")),
    );
  });
}

/** Texte lisible d'une page HTML (sans scripts, styles ni balises). */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

/** Récupère la page (redirections revalidées) et renvoie son texte pour Claude. */
export async function urlToContent(raw: string): Promise<MenuSourceContent> {
  let url = isFetchableUrl(raw);
  if (!url) throw new UrlSourceError("URL_BLOCKED");

  for (let redirects = 0; ; redirects++) {
    const response = await request(url);
    if (response.status >= 300 && response.status < 400 && response.location) {
      if (redirects >= MAX_REDIRECTS) throw new UrlSourceError("URL_UNREACHABLE");
      const next = isFetchableUrl(new URL(response.location, url).toString());
      if (!next) throw new UrlSourceError("URL_BLOCKED");
      url = next;
      continue;
    }
    if (response.status < 200 || response.status >= 300) {
      throw new UrlSourceError("URL_UNREACHABLE");
    }
    if (!/text\/html|application\/xhtml\+xml|text\/plain/i.test(response.type)) {
      throw new UrlSourceError("URL_NOT_HTML");
    }
    const text = /html/i.test(response.type)
      ? htmlToText(response.body.toString("utf8"))
      : response.body.toString("utf8").slice(0, MAX_TEXT_CHARS);
    return [
      {
        type: "text",
        text: `Contenu texte de la page ${url.toString()} :\n\n${text}`,
      },
    ];
  }
}
