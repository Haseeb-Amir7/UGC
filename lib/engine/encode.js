// MP4 encoding entirely in the browser: WebCodecs H.264 + AAC (Opus fallback) muxed with mp4-muxer.
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { SR } from "./audio";

export async function pickCodecs(W, H, fps) {
  if (typeof VideoEncoder === "undefined") throw new Error("This browser cannot encode video (WebCodecs missing). Use Chrome, Edge or Safari 17+ on a computer.");
  const video = { codec: "avc1.640028", width: W, height: H, bitrate: 8_000_000, framerate: fps, latencyMode: "quality" };
  if (!(await VideoEncoder.isConfigSupported(video)).supported) throw new Error("H.264 encoding is not supported in this browser.");
  let audio = { codec: "mp4a.40.2", sampleRate: SR, numberOfChannels: 2, bitrate: 192_000 };
  let audioName = "aac";
  if (typeof AudioEncoder === "undefined" || !(await AudioEncoder.isConfigSupported(audio)).supported) {
    audio = { codec: "opus", sampleRate: SR, numberOfChannels: 2, bitrate: 160_000 };
    audioName = "opus";
    if (typeof AudioEncoder === "undefined" || !(await AudioEncoder.isConfigSupported(audio)).supported) audio = null;
  }
  return { video, audio, audioName: audio ? audioName : null };
}

export function createEncoder({ W, H, fps, codecs }) {
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width: W, height: H, frameRate: fps },
    audio: codecs.audio ? { codec: codecs.audioName === "aac" ? "aac" : "opus", sampleRate: SR, numberOfChannels: 2 } : undefined,
    fastStart: "in-memory",
  });
  let error = null;
  const ve = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { error = e; } });
  ve.configure(codecs.video);
  let ae = null;
  if (codecs.audio) {
    ae = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { error = e; } });
    ae.configure(codecs.audio);
  }
  return {
    async addFrame(canvas, index) {
      if (error) throw error;
      while (ve.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
      const frame = new VideoFrame(canvas, { timestamp: Math.round((index * 1e6) / fps), duration: Math.round(1e6 / fps) });
      ve.encode(frame, { keyFrame: index % (fps * 2) === 0 });
      frame.close();
    },
    addAudio(left, right) {
      if (!ae) return;
      const block = 1024;
      for (let i = 0; i < left.length; i += block) {
        const len = Math.min(block, left.length - i);
        const data = new Float32Array(len * 2);
        data.set(left.subarray(i, i + len), 0); data.set(right.subarray(i, i + len), len);
        const ad = new AudioData({ format: "f32-planar", sampleRate: SR, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round((i * 1e6) / SR), data });
        ae.encode(ad); ad.close();
      }
    },
    async finish() {
      await ve.flush(); if (ae) await ae.flush();
      if (error) throw error;
      ve.close(); if (ae) ae.close();
      muxer.finalize();
      return new Blob([muxer.target.buffer], { type: "video/mp4" });
    },
  };
}
