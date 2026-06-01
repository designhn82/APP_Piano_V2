// src/audio/ProPianoAudioEngine.js
// Wrapper giữ tương thích với các bản code cũ có import ProPianoAudioEngine.
import PianoAudioEngine, { PianoAudioEngine as BasePianoAudioEngine } from "./PianoAudioEngine.js";

export class ProPianoAudioEngine extends BasePianoAudioEngine {}
export default ProPianoAudioEngine;
