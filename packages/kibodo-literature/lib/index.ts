/** A public-domain work to type passages from. */
export type CorpusInfo = {
  readonly id: string;
  readonly title: string;
  readonly author: string;
};

/** A passage to type, a single paragraph or part of one. */
export type Passage = {
  /** The section label, such as "Item 1.01", or empty. */
  readonly section: string;
  /** The title of the section the passage comes from. */
  readonly title: string;
  /** Printable ASCII, single spaced. */
  readonly text: string;
};

export type Corpus = CorpusInfo & {
  readonly passages: readonly Passage[];
};

/** Every corpus, in the order the switch lists them. Loading is lazy. */
export const corpora: readonly CorpusInfo[] = [
  {
    id: "wealth-of-nations",
    title: "The Wealth of Nations",
    author: "Adam Smith",
  },
];

export function findCorpus(id: string): CorpusInfo {
  return corpora.find((corpus) => corpus.id === id) ?? corpora[0];
}

export async function loadCorpus(id: string): Promise<Corpus> {
  const info = findCorpus(id);
  switch (info.id) {
    case "wealth-of-nations": {
      const { default: data } = await import(
        /* webpackChunkName: "literature-wealth-of-nations" */ "./data/wealth-of-nations.json",
        { with: { type: "json" } }
      );
      return { ...info, passages: data.excerpts };
    }
    default:
      throw new Error(`Unknown corpus ${info.id}`);
  }
}

/** The caption under the text, e.g. "Item 1.01 · The Division of Labor". */
export function passageCaption({ section, title }: Passage): string {
  return section ? `${section} · ${title}` : title;
}
