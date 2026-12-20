import React from "react";
import { Composition } from "remotion";
import { AutopremiereVideo } from "./AutopremiereVideo";
import { DEFAULT_VIDEO_PROPS, type AutopremiereVideoProps } from "./types";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AutopremiereVertical"
        component={AutopremiereVideo}
        durationInFrames={DEFAULT_VIDEO_PROPS.durationInFrames}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_VIDEO_PROPS}
        calculateMetadata={({ props }) => {
          const typed = props as AutopremiereVideoProps;
          return {
            durationInFrames: Math.max(60, Number(typed.durationInFrames) || 240),
            fps: 30,
            width: 1080,
            height: 1920,
          };
        }}
      />
      <Composition
        id="AutopremiereWide"
        component={AutopremiereVideo}
        durationInFrames={DEFAULT_VIDEO_PROPS.durationInFrames}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          ...DEFAULT_VIDEO_PROPS,
          width: 1920,
          height: 1080,
        }}
        calculateMetadata={({ props }) => {
          const typed = props as AutopremiereVideoProps;
          return {
            durationInFrames: Math.max(60, Number(typed.durationInFrames) || 240),
            fps: 30,
            width: 1920,
            height: 1080,
          };
        }}
      />
    </>
  );
};
