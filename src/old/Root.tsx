// import { Composition } from "remotion";
// import { VideoTemplate, Slide } from "./VideoTemplate";

// const DEFAULT_SLIDES: Slide[] = [
//   {
//     image: "",
//     duration: 1,
//     transition: "fade",
//     kenBurns: { direction: "zoom-in", intensity: 0.1 },
//   },
// ];

// export const RemotionRoot = () => {
//   return (
//     <Composition
//       id="DynamicVideo"
//       component={VideoTemplate}
//       durationInFrames={30}
//       fps={30}
//       width={1280}
//       height={720}
//       defaultProps={{
//         slides: DEFAULT_SLIDES,
//         fps: 30,
//         backgroundColor: "black",
//         audioUrl: undefined,
//         assContent: undefined,
//         audioDuration: undefined,
//       }}
//       calculateMetadata={({ props }) => {
//         const slides = (props.slides ?? DEFAULT_SLIDES) as Slide[];
//         const fps = props.fps ?? 30;

//         const totalDurationInSeconds = slides.reduce(
//           (sum: number, slide: Slide) => sum + (slide.duration ?? 1),
//           0
//         );

//         return {
//           durationInFrames: Math.ceil(totalDurationInSeconds * fps),
//           fps,
//         };
//       }}
//     />
//   );
// };
