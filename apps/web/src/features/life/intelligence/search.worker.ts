import { expose } from "comlink";
import { createWorkerEngine } from "./worker-engine";

expose(createWorkerEngine());
