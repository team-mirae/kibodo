import { injectable } from "@fastr/invert";
import { Manifest, ManifestContext } from "@keybr/assets";
import { type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

@injectable()
export class View {
  readonly preloadHeaders: readonly string[];

  constructor(readonly manifest: Manifest) {
    // Fonts come from Google Fonts, linked in the page head.
    this.preloadHeaders = [];
  }

  renderPage(element: ReactNode): string {
    return (
      "<!DOCTYPE html>" +
      renderToStaticMarkup(
        <ManifestContext.Provider value={this.manifest}>
          {element}
        </ManifestContext.Provider>,
      )
    );
  }
}
