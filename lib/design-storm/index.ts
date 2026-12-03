// Everything the design storm page uses, in one place. Plain modules underneath.
import { alternatingBlock, buildStorm, chicago, reversals, stepCount } from "./methods.ts";
import type { Method, Storm, StormStep } from "./methods.ts";
export { alternatingBlock, buildStorm, chicago, reversals, stepCount };
export type { Method, Storm, StormStep };
export { fitCurve, publishedCurve } from "./curve.ts";
export type { DepthCurve } from "./curve.ts";
export { ecccSource, ghdSource } from "./sources.ts";
export type { GhdChoice, StormSource } from "./sources.ts";
export * as files from "./export.ts";

export const STEPS_MIN = [5, 10, 15, 30, 60] as const;
