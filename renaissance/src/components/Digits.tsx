import art from "@/art/digits.json";

const GAP = 60; // Space between two digits of the strip, so that a neighbour never shows.
/** The ten poster digits, once per page. Digits below only point at them. */
export const DigitSheet = () => (
  <svg width="0" height="0" className="digit-sheet" aria-hidden="true"><defs><g id="reel">{art.d.map((d, i) => <path key={i} d={d} transform={`translate(0 ${i * (art.h + GAP)})`} />)}</g></defs></svg>
);

/** An amount in the church's poster letters. Each digit is a strip that rolls to its place. Decoration: the same amount is always written as text too. */
export function Digits({ text, sign = "US$" }: { text: string; sign?: string }) {
  return (
    <span className="digits" aria-hidden="true">
      <i className="digits-sign">{sign}</i>
      {[...text].map((c, i) => /\d/.test(c)
        ? <svg key={i} viewBox={`0 0 ${art.w} ${art.h}`} preserveAspectRatio="none"><g style={{ transform: `translateY(${-Number(c) * (art.h + GAP)}px)`, transitionDelay: `${i * 40}ms` }}><use href="#reel" /></g></svg>
        : <i key={i} className={c === "," ? "digits-comma" : "digits-dot"} />)}
    </span>
  );
}
