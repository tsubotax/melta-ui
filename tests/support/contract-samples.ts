/**
 * 契約（design/contracts/components/*.contract.json）の見本を読む道具。
 * contract-samples.spec.ts・contract-samples-browser.spec.ts・reset-vrt.spec.ts が使う。
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const CONTRACTS_DIR = resolve("design/contracts/components");

export interface ContractSample {
  /** 契約の id。見本が種類ごとにあるときは "card.link" のように種類の名前を付ける */
  name: string;
  html: string;
}

/** すべての契約の見本。htmlSample は、文字列 1 つか、種類ごとの object */
export function contractSamples(): ContractSample[] {
  return readdirSync(CONTRACTS_DIR)
    .filter((file) => file.endsWith(".contract.json"))
    .sort()
    .flatMap((file) => {
      const { id, htmlSample } = JSON.parse(readFileSync(join(CONTRACTS_DIR, file), "utf-8")) as {
        id: string;
        htmlSample?: string | Record<string, string>;
      };
      return typeof htmlSample === "string"
        ? [{ name: id, html: htmlSample }]
        : Object.entries(htmlSample ?? {}).map(([variant, html]) => ({ name: `${id}.${variant}`, html }));
    });
}
