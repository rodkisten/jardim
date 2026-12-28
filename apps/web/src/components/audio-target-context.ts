import { createContext } from "react";
import type { AudioTarget } from "../utils/audio-target";

export const AudioTargetContext = createContext<AudioTarget>({});
