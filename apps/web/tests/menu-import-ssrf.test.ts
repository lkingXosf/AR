/** Protection SSRF et conversion HTML de l'import par URL (sans réseau). */
import { describe, expect, it } from "vitest";

import { isFetchableUrl, isPublicAddress } from "@/features/menu-import/sources/network";
import { htmlToText } from "@/features/menu-import/sources/url";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.10",
    "169.254.169.254", // métadonnées cloud
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
  ])("refuse %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["8.8.8.8", "93.184.216.34", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])(
    "accepte %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );

  it("refuse ce qui n'est pas une adresse IP", () => {
    expect(isPublicAddress("example.com")).toBe(false);
  });
});

describe("isFetchableUrl", () => {
  it.each([
    "https://resto.example/menu",
    "http://www.resto.example",
    "https://resto.example:443/carte",
  ])("accepte %s", (url) => {
    expect(isFetchableUrl(url)).not.toBeNull();
  });

  it.each([
    "ftp://resto.example",
    "file:///etc/passwd",
    "http://localhost/menu",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://intranet/",
    "http://imprimante.local/",
    "http://user:pass@resto.example/",
    "http://resto.example:8080/",
    "pas une url",
  ])("refuse %s", (url) => {
    expect(isFetchableUrl(url)).toBeNull();
  });
});

describe("htmlToText", () => {
  it("garde le texte lisible et retire scripts, styles et balises", () => {
    const html = `<html><head><style>p{color:red}</style><script>alert(1)</script></head>
      <body><h1>Carte</h1><p>Tajine&nbsp;d&#39;agneau &amp; pruneaux</p><p>145 MAD</p></body></html>`;
    const text = htmlToText(html);
    expect(text).toContain("Carte");
    expect(text).toContain("Tajine d'agneau & pruneaux");
    expect(text).toContain("145 MAD");
    expect(text).not.toContain("alert");
    expect(text).not.toContain("color");
    expect(text).not.toContain("<");
  });
});
