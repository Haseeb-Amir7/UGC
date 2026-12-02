"""Optional AI video (image-to-video) via a Hugging Face Gradio Space on free ZeroGPU quota.

Disabled unless HF_VIDEO_SPACE is set. Space APIs differ, so the call shape is configurable:
  HF_VIDEO_SPACE      owner/space (pin a Space you have checked yourself)
  HF_VIDEO_API_NAME   endpoint name, default /generate_video
The adapter sends (image, prompt) as the first two inputs and accepts a video path or
{"video": path} as output. Any failure returns None and the pipeline keeps the composited scene.
"""
import shutil
import time
from .. import config


def enabled():
    return bool(config.HF_VIDEO_SPACE)


def image_to_video(image_path, prompt, out_path):
    """Returns dict(model, latency_ms, source) or raises."""
    from gradio_client import Client, handle_file           # optional dependency
    t0 = time.time()
    client = Client(config.HF_VIDEO_SPACE, hf_token=config.HF_TOKEN)
    result = client.predict(handle_file(str(image_path)), prompt, api_name=config.HF_VIDEO_API_NAME)
    path = result
    if isinstance(result, (list, tuple)):
        path = result[0]
    if isinstance(path, dict):
        path = path.get("video") or path.get("path") or path.get("value")
    if not path:
        raise RuntimeError(f"unexpected Space output: {type(result).__name__}")
    shutil.copy(path, out_path)
    return {"model": f"hf_space:{config.HF_VIDEO_SPACE}", "latency_ms": int((time.time() - t0) * 1000)}
