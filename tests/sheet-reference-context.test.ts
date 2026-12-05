// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { enhanceSheet } from "../src/content/sheet";

const settings = { enabled: true, bilingual: true };
const overlay = ".dd55-reference, .dd55-reference-host, [data-dd55-open]";
const features = `
  <section id="features">
    <h2>Features &amp; Traits</h2>
    <p id="prose-dark">Cette aptitude accorde la <strong>vision dans le noir</strong> à courte portée.</p>
    <p id="prose-heal">Le groupe dispose de <strong>soins</strong> après le repos.</p>
    <p id="prose-english">The trait lets you see with <strong>Darkvision</strong>.</p>
    <a id="native" href="#natif">Règle de la table</a>
  </section>`;
const spells = `
  <div role="row"><h3 id="true-dark">Darkvision</h3></div>
  <div role="row"><h3 id="true-heal">Soins</h3></div>`;

function markup() {
  document.body.innerHTML = `
    <main aria-label="D&D 2024 Character Sheet">
      ${features}
      <section><h2>Spells</h2><div id="spell-rows">${spells}</div></section>
    </main>
    <aside id="dd55-companion"></aside>`;
}

function assertOpens(selector: string, entryId: string) {
  const links = document.querySelectorAll<HTMLElement>(`${selector} .dd55-reference [data-dd55-open]`);
  expect(links).toHaveLength(1);
  const opened: string[] = [];
  const listener = (e: Event) => opened.push((e as CustomEvent<string>).detail);
  document.addEventListener("dd55:open-entry", listener);
  try {
    links[0].click();
    expect(opened).toEqual([entryId]);
  } finally {
    document.removeEventListener("dd55:open-entry", listener);
  }
}

describe("QE pilote : sens d’un lien dans la fiche", () => {
  beforeEach(markup);
  for (const [label, selector] of [
    ["vision dans le noir", "#prose-dark"],
    ["soins", "#prose-heal"],
    ["Darkvision", "#prose-english"],
  ] as const) {
    it(`n’ajoute aucun lien pour « ${label} » dans une description`, () => {
      enhanceSheet(document, settings);
      expect(document.querySelectorAll(`${selector} :is(${overlay})`)).toHaveLength(0);
    });
  }

  it("ouvre les deux véritables sorts, dans les deux langues", () => {
    enhanceSheet(document, settings);
    assertOpens("#true-dark", "spell-vision-dans-le-noir");
    assertOpens("#true-heal", "spell-soins");
  });

  it("ouvre les mêmes sorts sans doublon après recréation des lignes", () => {
    enhanceSheet(document, settings);
    const rows = document.querySelector("#spell-rows")!;
    rows.innerHTML = spells;
    enhanceSheet(rows, settings);
    enhanceSheet(rows, settings);
    assertOpens("#true-dark", "spell-vision-dans-le-noir");
    assertOpens("#true-heal", "spell-soins");
  });

  it("n'injecte pas de liens après recréation de l’aptitude", () => {
    enhanceSheet(document, settings);
    document.querySelector("#features")!.outerHTML = features;
    const replaced = document.querySelector("#features")!;
    enhanceSheet(replaced, settings);
    enhanceSheet(replaced, settings);
    expect(replaced.querySelectorAll(overlay)).toHaveLength(0);
  });

  it("distingue la description, l’aptitude d’espèce et le vrai sort homonyme", () => {
    document.body.innerHTML = `
      <div>Orc</div>
      <section><h2>Features &amp; Traits</h2>
        <div role="row"><h3 id="trait-name">Darkvision</h3></div>
        <div class="description">La créature bénéficie de <strong id="trait-prose">Darkvision</strong>.</div>
      </section>
      <section><h2>Spells</h2><div class="spell-row"><h3 id="spell-name">Darkvision</h3></div></section>
      <aside id="dd55-companion"></aside>`;
    enhanceSheet(document, settings);
    expect(document.querySelector("#trait-prose :is(" + overlay + ")")).toBeNull();
    assertOpens("#trait-name", "species-orc");
    assertOpens("#spell-name", "spell-vision-dans-le-noir");
  });

  it.each([true, false])("retire le lien de sort quand la ligne devient du texte (badge présent : %s)", (keepBadge) => {
    enhanceSheet(document, settings);
    const spell = document.querySelector<HTMLElement>("#true-dark")!;
    expect(spell.classList.contains("dd55-reference-host")).toBe(true);
    if (!keepBadge) spell.querySelector(".dd55-reference")!.remove();
    const paragraph = document.createElement("p");
    paragraph.append(spell);
    document.querySelector("#features")!.append(paragraph);
    enhanceSheet(spell, settings);
    expect(spell.matches(overlay)).toBe(false);
    expect(spell.dataset.dd55LinkEntry).toBeUndefined();
    expect(spell.querySelector(".dd55-reference")).toBeNull();
    expect(spell.title).toBe("Darkvision"); // Le libellé bilingue n’est pas un lien.
  });

  it("préserve le lien natif", () => {
    const native = document.querySelector("#native");
    enhanceSheet(document, settings);
    expect(document.querySelector("#native")).toBe(native);
    expect(native?.getAttribute("href")).toBe("#natif");
  });
});
