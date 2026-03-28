// import {
//   AbsoluteFill,
//   Audio,
//   Img,
//   Sequence,
//   useCurrentFrame,
//   interpolate,
// } from "remotion";
// import { parseAss, SubtitleCue } from "./utils/parseAss";

// // ─────────────────────────────────────────────
// // Types
// // ─────────────────────────────────────────────

// export type Slide = {
//   image: string;
//   duration: number; // seconds
//   transition: string;
//   kenBurns: { direction: string; intensity: number };
// };

// export type VideoTemplateProps = {
//   slides: Slide[];
//   fps: number;
//   backgroundColor: string;
//   audioUrl?: string;
//   assContent?: string;
//   audioDuration?: number;
// };

// // ─────────────────────────────────────────────
// // Helpers
// // ─────────────────────────────────────────────

// /**
//  * Normalize direction strings the AI might return into the
//  * exact strings the SlideRenderer switch handles.
//  */
// function normalizeDirection(direction: string): string {
//   const map: Record<string, string> = {
//     in: "zoom-in",
//     out: "zoom-out",
//     "zoom in": "zoom-in",
//     "zoom out": "zoom-out",
//     left: "pan-left",
//     right: "pan-right",
//     up: "pan-up",
//     down: "pan-down",
//   };
//   return map[direction?.toLowerCase()] ?? direction ?? "zoom-in";
// }

// // ─────────────────────────────────────────────
// // Root composition component
// // ─────────────────────────────────────────────

// export const VideoTemplate = ({
//   slides,
//   fps,
//   backgroundColor,
//   audioUrl,
//   assContent,
// }: VideoTemplateProps) => {
//   const subtitles: SubtitleCue[] = assContent ? parseAss(assContent) : [];

//   let currentFrameOffset = 0;

//   return (
//     <AbsoluteFill style={{ backgroundColor }}>
//       {/* ── Voiceover audio: starts at frame 0, plays its natural length ── */}
//       {audioUrl && <Audio src={audioUrl} />}

//       {/* ── Image slides ── */}
//       {slides.map((slide, index) => {
//         const durationInFrames = Math.ceil(slide.duration * fps);
//         const startFrame = currentFrameOffset;
//         currentFrameOffset += durationInFrames;

//         return (
//           <Sequence
//             key={`slide-${index}`}
//             from={startFrame}
//             durationInFrames={durationInFrames}
//           >
//             <SlideRenderer
//               slide={{
//                 ...slide,
//                 kenBurns: {
//                   direction: normalizeDirection(slide.kenBurns?.direction),
//                   // Clamp intensity to match the prompt range (0.05–0.5)
//                   intensity: Math.max(
//                     0.05,
//                     Math.min(0.5, slide.kenBurns?.intensity ?? 0.1)
//                   ),
//                 },
//               }}
//               fps={fps}
//             />
//           </Sequence>
//         );
//       })}

//       {/* ── Subtitle cues, each in its own timed Sequence ── */}
//       {subtitles.map((cue, index) => {
//         const startFrame = Math.round(cue.start * fps);
//         const endFrame = Math.round(cue.end * fps);
//         const durationInFrames = Math.max(1, endFrame - startFrame);

//         return (
//           <Sequence
//             key={`sub-${index}`}
//             from={startFrame}
//             durationInFrames={durationInFrames}
//           >
//             <SubtitleOverlay text={cue.text} />
//           </Sequence>
//         );
//       })}
//     </AbsoluteFill>
//   );
// };

// // ─────────────────────────────────────────────
// // Subtitle overlay
// // ─────────────────────────────────────────────

// const SubtitleOverlay = ({ text }: { text: string }) => {
//   return (
//     <AbsoluteFill
//       style={{
//         justifyContent: "flex-end",
//         alignItems: "center",
//         paddingBottom: 60,
//         pointerEvents: "none",
//       }}
//     >
//       <div
//         style={{
//           backgroundColor: "rgba(0,0,0,0.55)",
//           borderRadius: 8,
//           padding: "10px 24px",
//           maxWidth: "80%",
//           textAlign: "center",
//         }}
//       >
//         {text.split("\n").map((line, i) => (
//           <p
//             key={i}
//             style={{
//               color: "white",
//               fontSize: 42,
//               fontFamily: "Tahoma, sans-serif",
//               fontWeight: "bold",
//               margin: "4px 0",
//               textShadow: "2px 2px 6px rgba(0,0,0,0.8)",
//               lineHeight: 1.3,
//             }}
//           >
//             {line}
//           </p>
//         ))}
//       </div>
//     </AbsoluteFill>
//   );
// };

// // ─────────────────────────────────────────────
// // Individual slide renderer (Ken Burns + transition)
// // ─────────────────────────────────────────────

// const SlideRenderer = ({
//   slide,
//   fps,
// }: {
//   slide: Slide;
//   fps: number;
// }) => {
//   const frame = useCurrentFrame();
//   const totalFrames = Math.ceil(slide.duration * fps);
//   const intensity = slide.kenBurns.intensity ?? 0.1;

//   // ── Ken Burns ──
//   let scale = 1;
//   let translateX = 0;
//   let translateY = 0;

//   switch (slide.kenBurns.direction) {
//     case "zoom-in":
//       scale = interpolate(frame, [0, totalFrames], [1, 1 + intensity]);
//       break;
//     case "zoom-out":
//       scale = interpolate(frame, [0, totalFrames], [1 + intensity, 1]);
//       break;
//     case "pan-left":
//       translateX = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       break;
//     case "pan-right":
//       translateX = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       break;
//     case "pan-up":
//       translateY = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       break;
//     case "pan-down":
//       translateY = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       break;
//     case "up-left":
//       translateX = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       translateY = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       break;
//     case "up-right":
//       translateX = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       translateY = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       break;
//     case "down-left":
//       translateX = interpolate(frame, [0, totalFrames], [0, -10 * intensity]);
//       translateY = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       break;
//     case "down-right":
//       translateX = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       translateY = interpolate(frame, [0, totalFrames], [0, 10 * intensity]);
//       break;
//     default:
//       scale = 1;
//   }

//   // ── Transition / opacity ──
//   let opacity = 1;
//   const transitionFrames = Math.min(15, Math.floor(totalFrames / 2));

//   switch (slide.transition) {
//     case "fade":
//       opacity = interpolate(
//         frame,
//         [0, transitionFrames, totalFrames - transitionFrames, totalFrames],
//         [0, 1, 1, 0],
//         { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
//       );
//       break;

//     case "fade-to-black":
//       // Fade in from black at start, fade out to black at end
//       opacity = interpolate(
//         frame,
//         [0, transitionFrames, totalFrames - transitionFrames, totalFrames],
//         [0, 1, 1, 0],
//         { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
//       );
//       break;

//     case "fade-to-white":
//       opacity = interpolate(
//         frame,
//         [0, transitionFrames, totalFrames - transitionFrames, totalFrames],
//         [0, 1, 1, 0],
//         { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
//       );
//       break;

//     case "crossfade":
//       // Fade in only (out is handled by the next slide fading in over it)
//       opacity = interpolate(frame, [0, transitionFrames], [0, 1], {
//         extrapolateLeft: "clamp",
//         extrapolateRight: "clamp",
//       });
//       break;

//     case "slide-left":
//     case "slide-right":
//     case "slide-up":
//     case "slide-down":
//     case "zoom":
//     case "wipe":
//       // These would need more complex implementations with spring/translate.
//       // For now they render at full opacity — extend here as needed.
//       opacity = 1;
//       break;

//     default:
//       opacity = 1;
//   }

//   return (
//     <AbsoluteFill
//       style={{
//         opacity,
//         transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
//         overflow: "hidden",
//       }}
//     >
//       <Img
//         src={slide.image}
//         style={{
//           width: "100%",
//           height: "100%",
//           objectFit: "cover",
//         }}
//       />
//     </AbsoluteFill>
//   );
// };
