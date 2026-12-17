import bada from "./data/bada.json" with { type: "json" };

export type CodeLanguage = "rust" | "javascript" | "swift" | "cpp";

export type CodeExcerpt = {
  /** Path of the file inside the source repository. */
  readonly path: string;
  readonly startLine: number;
  readonly endLine: number;
  readonly language: CodeLanguage;
  /** Verbatim code, comment lines stripped, common indentation removed. */
  readonly text: string;
};

/** The repository and the exact commit every excerpt was copied from. */
export const codeSource: { readonly repo: string; readonly commit: string } = {
  repo: bada.source,
  commit: bada.commit,
};

/** A permanent link to the excerpt's lines at the pinned commit. */
export function excerptUrl({
  path,
  startLine,
  endLine,
}: Pick<CodeExcerpt, "path" | "startLine" | "endLine">): string {
  return `${codeSource.repo}/blob/${codeSource.commit}/${path}#L${startLine}-L${endLine}`;
}

export function codeExcerpts(): readonly CodeExcerpt[] {
  return bada.excerpts as readonly CodeExcerpt[];
}

export function toTypingText({ text }: Pick<CodeExcerpt, "text">): string {
  return text.replace(/\s+/g, " ").trim();
}
