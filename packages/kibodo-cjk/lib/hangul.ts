import { Layout } from "@keybr/keyboard";
import { type StrokeUnit } from "@keybr/textinput";
import { type CodePoint } from "@keybr/unicode";

const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const finals = "ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";

/** Letters which are typed as two, whether by 2-set or 3-set. */
const compounds: Readonly<Record<string, string>> = {
  ㅘ: "ㅗㅏ",
  ㅙ: "ㅗㅐ",
  ㅚ: "ㅗㅣ",
  ㅝ: "ㅜㅓ",
  ㅞ: "ㅜㅔ",
  ㅟ: "ㅜㅣ",
  ㅢ: "ㅡㅣ",
  ㄳ: "ㄱㅅ",
  ㄵ: "ㄴㅈ",
  ㄶ: "ㄴㅎ",
  ㄺ: "ㄹㄱ",
  ㄻ: "ㄹㅁ",
  ㄼ: "ㄹㅂ",
  ㄽ: "ㄹㅅ",
  ㄾ: "ㄹㅌ",
  ㄿ: "ㄹㅍ",
  ㅀ: "ㄹㅎ",
  ㅄ: "ㅂㅅ",
};

/** 3-set types these as two only if the layout has no key for them. */
const doubles: Readonly<Record<string, string>> = {
  ㄲ: "ㄱㄱ",
  ㄸ: "ㄷㄷ",
  ㅃ: "ㅂㅂ",
  ㅆ: "ㅅㅅ",
  ㅉ: "ㅈㅈ",
};

/**
 * 3-set popular and final have a second ㅗ and ㅜ, on the / and 9 keys, for
 * compound vowels. The layouts give them private code points.
 */
const altO = "\ue169";
const altU = "\ue16e";

const initialStroke = (letter: string): string =>
  String.fromCodePoint(0x1100 + initials.indexOf(letter));
const vowelStroke = (letter: string): string =>
  String.fromCodePoint(0x1161 + letter.codePointAt(0)! - 0x314f);
const finalStroke = (letter: string): string =>
  String.fromCodePoint(0x11a8 + finals.indexOf(letter));

type Syllable = { initial: string; vowel: string; final: string | null };

function split(char: string): Syllable {
  const index = char.codePointAt(0)! - 0xac00;
  if (index < 0 || index >= 19 * 21 * 28) {
    throw new Error(`Not a hangul syllable: ${char}`);
  }
  const final = index % 28;
  return {
    initial: initials[Math.floor(index / 588)],
    vowel: String.fromCodePoint(0x314f + (Math.floor(index / 28) % 21)),
    final: final > 0 ? finals[final - 1] : null,
  };
}

function twoSet({ initial, vowel, final }: Syllable): string[] {
  const letters = [initial, vowel, final ?? ""];
  return [letters.map((letter) => compounds[letter] ?? letter).join("")];
}

function threeSet(
  { initial, vowel, final }: Syllable,
  has: (stroke: string) => boolean,
): string[] {
  /** The direct key first, then the letters it is composed of. */
  const options = (
    letter: string,
    stroke: (letter: string) => string,
  ): string[] => {
    const list = [stroke(letter)];
    const parts = compounds[letter] ?? doubles[letter];
    if (parts != null) {
      list.push([...parts].map(stroke).join(""));
    }
    return list.filter((strokes) => [...strokes].every(has));
  };
  const initialOptions = options(initial, initialStroke);
  let vowelOptions = options(vowel, vowelStroke);
  for (const [main, alt] of [
    [vowelStroke("ㅗ"), altO],
    [vowelStroke("ㅜ"), altU],
  ]) {
    if (has(alt)) {
      vowelOptions = vowelOptions.flatMap((strokes) => {
        if (!strokes.startsWith(main)) {
          return [strokes];
        }
        const other = alt + strokes.substring(1);
        return strokes === main ? [strokes, other] : [other, strokes];
      });
    }
  }
  const finalOptions = final != null ? options(final, finalStroke) : [""];
  return initialOptions.flatMap((a) =>
    vowelOptions.flatMap((b) => finalOptions.map((c) => a + b + c)),
  );
}

export function hangulUnits(
  reading: string,
  layout: Layout,
  has: (stroke: string) => boolean,
): StrokeUnit[] {
  return [...reading].map((char) => {
    if (char === " ") {
      return { size: 1, spellings: [" "] };
    }
    const syllable = split(char);
    return {
      size: 1,
      spellings:
        layout === Layout.KO_2SET ? twoSet(syllable) : threeSet(syllable, has),
    };
  });
}

/**
 * How a hangul keystroke is printed on a key, or null if it is not one.
 * 3-set strokes are conjoining letters, which do not render on their own.
 */
export function hangulLabel(codePoint: CodePoint): string | null {
  if (codePoint >= 0x3131 && codePoint <= 0x3163) {
    return String.fromCodePoint(codePoint);
  }
  if (codePoint >= 0x1100 && codePoint <= 0x1112) {
    return initials[codePoint - 0x1100];
  }
  if (codePoint >= 0x1161 && codePoint <= 0x1175) {
    return String.fromCodePoint(codePoint - 0x1161 + 0x314f);
  }
  if (codePoint >= 0x11a8 && codePoint <= 0x11c2) {
    return finals[codePoint - 0x11a8];
  }
  switch (codePoint) {
    case 0xe169:
      return "ㅗ";
    case 0xe16e:
      return "ㅜ";
  }
  return null;
}

/** Tells the finals of 3-set apart from its initials, e.g. "-ㄱ" from "ㄱ". */
export function isHangulFinal(codePoint: CodePoint): boolean {
  return codePoint >= 0x11a8 && codePoint <= 0x11c2;
}

/** Two letters to the one they compose, e.g. "ㅗㅏ" to "ㅘ". */
const compositions = new Map(
  Object.entries(compounds).map(([letter, parts]) => [parts, letter]),
);
const doubleCompositions = new Map(
  Object.entries(doubles).map(([letter, parts]) => [parts, letter]),
);

/**
 * Composes keystrokes the way an input method shows them while typing, with
 * the last syllable possibly incomplete: ㅇ, 아, 안, 안ㄴ, 안녀, 안녕.
 */
export function composeHangul(strokes: string): string {
  let text = "";
  let initial = "";
  let vowel = "";
  let final = "";
  const flush = () => {
    text +=
      initial !== "" && vowel !== ""
        ? String.fromCodePoint(
            0xac00 +
              initials.indexOf(initial) * 588 +
              (vowel.codePointAt(0)! - 0x314f) * 28 +
              (final !== "" ? finals.indexOf(final) + 1 : 0),
          )
        : initial + vowel + final;
    initial = vowel = final = "";
  };
  for (const stroke of strokes) {
    const codePoint = stroke.codePointAt(0)!;
    const letter = hangulLabel(codePoint);
    if (letter == null) {
      flush();
      text += stroke;
      continue;
    }
    const threeSet = codePoint < 0x3131 || codePoint > 0x3163;
    if (letter >= "ㅏ") {
      const compound = compositions.get(vowel + letter);
      if (final !== "") {
        // In 2-set, the last consonant turns out to start this syllable.
        let next = "";
        if (!threeSet) {
          const parts = compounds[final];
          next = parts != null ? parts[1] : final;
          final = parts != null ? parts[0] : "";
        }
        flush();
        initial = next;
        vowel = letter;
      } else if (vowel === "") {
        vowel = letter;
      } else if (compound != null) {
        vowel = compound;
      } else {
        flush();
        vowel = letter;
      }
    } else if (threeSet ? isHangulFinal(codePoint) : initial + vowel !== "") {
      const compound =
        compositions.get(final + letter) ??
        (threeSet ? doubleCompositions.get(final + letter) : undefined);
      if (final !== "" && compound != null) {
        final = compound;
      } else if (
        initial !== "" &&
        vowel !== "" &&
        final === "" &&
        finals.includes(letter)
      ) {
        final = letter;
      } else {
        flush();
        if (threeSet) {
          final = letter;
        } else {
          initial = letter;
        }
      }
    } else {
      const double =
        vowel + final === ""
          ? doubleCompositions.get(initial + letter)
          : undefined;
      if (threeSet && double != null) {
        initial = double;
      } else {
        flush();
        initial = letter;
      }
    }
  }
  flush();
  return text;
}
