export type SubtitleCue = {
  start: number; // seconds
  end: number;   // seconds
  text: string;
};

function parseAssTime(timeStr: string): number {
  // Format: H:MM:SS.CC
  const [h, m, rest] = timeStr.split(":");
  const [s, cs] = rest.split(".");
  return (
    parseInt(h) * 3600 +
    parseInt(m) * 60 +
    parseInt(s) +
    parseInt(cs) / 100
  );
}

export function parseAss(assContent: string): SubtitleCue[] {
  const lines = assContent.split("\n");
  const cues: SubtitleCue[] = [];

  for (const line of lines) {
    if (!line.startsWith("Dialogue:")) continue;

    // Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
    const parts = line.split(",");
    if (parts.length < 10) continue;

    const start = parseAssTime(parts[1].trim());
    const end = parseAssTime(parts[2].trim());

    // Text is everything after the 9th comma
    const rawText = parts.slice(9).join(",").trim();
    const text = rawText
      .replace(/\{[^}]*\}/g, "")   // remove {override tags}
      .replace(/\\N/g, "\n")        // \N → newline
      .replace(/\\n/g, "\n")        // \n → newline
      .trim();

    if (text.length > 0) {
      cues.push({ start, end, text });
    }
  }

  return cues;
}
