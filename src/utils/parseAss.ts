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
    parseInt(h, 10) * 3600 +
    parseInt(m, 10) * 60 +
    parseInt(s, 10) +
    parseInt(cs, 10) / 100
  );
}

export function parseAss(assContent: string): SubtitleCue[] {
  const lines = assContent.split("\n");
  const cues: SubtitleCue[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed.startsWith("Dialogue:")) continue;

    // Format:
    // Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
    const parts = trimmed.split(",");

    if (parts.length < 10) continue;

    const start = parseAssTime(parts[1].trim());
    const end = parseAssTime(parts[2].trim());

    // Text is everything after the 9th comma
    const rawText = parts.slice(9).join(",").trim();

    let text = rawText
      .replace(/\{[^}]*\}/g, "") // remove ASS override tags like {\i1}
      .replace(/\\N/g, "\n")     // ASS newline
      .replace(/\\n/g, "\n")     // fallback newline
      .trim();

    text = text.replace(/\\/g, " ");
    if (text.length > 0) {
      cues.push({
        start,
        end,
        text,
      });
    }
  }

  // Optional debug
  // console.log("Parsed ASS subtitles:", cues);

  return cues;
}