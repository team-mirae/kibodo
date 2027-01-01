import { type Language } from "@keybr/keyboard";
import { Enum, type EnumItem } from "@keybr/lang";
import {
  type FontFace,
  FONTS_FACES,
  type Script,
  UBUNTU_MONO,
} from "@keybr/themes";
import { type CSSProperties } from "react";

export class Font implements EnumItem {
  static readonly ALL = new Enum<Font>(
    ...FONTS_FACES.map((fontFace) => new Font(fontFace)),
  );

  static get default() {
    return (
      Font.ALL.find(({ name }) => name === UBUNTU_MONO.name) ?? Font.ALL.at(0)
    );
  }

  static select(language: Language) {
    const fonts = Font.ALL.filter((font) =>
      font.scripts.includes(language.script),
    );
    // There is no bundled font for every script, e.g. none for hangul.
    return fonts.length > 0 ? new Enum(...fonts) : Font.ALL;
  }

  static find(fonts: Enum<Font>, font: Font) {
    return fonts.has(font) ? font : fonts.at(0);
  }

  readonly id: string;
  readonly name: string;
  readonly scripts: readonly Script[];
  readonly cssProperties: CSSProperties;

  private constructor(fontFace: FontFace) {
    this.id = `${fontFace.family}-${fontFace.weight}-${fontFace.style}`;
    this.name = fontFace.name;
    this.scripts = fontFace.scripts;
    this.cssProperties = Object.freeze({ ...fontFace.cssProperties });
    Object.freeze(this);
  }

  toString() {
    return this.id;
  }

  toJSON() {
    return this.id;
  }
}
