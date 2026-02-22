import { Composition } from "remotion";
import { VideoTemplate } from "./VideoTemplate";

export const RemotionRoot = ({ slides, fps, backgroundColor }: any) => {
  const totalDurationInSeconds = slides.reduce((sum: number, slide: any) => sum + slide.duration, 0);
  const durationInFrames = Math.ceil(totalDurationInSeconds * fps);

  return (
    <Composition
      id="DynamicVideo"
      component={VideoTemplate}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1280}
      height={720}
      defaultProps={{
        slides,
        fps,
        backgroundColor,
      }}
    />
  );
};
