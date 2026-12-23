"""Run offline with numpy, pillow and onnxruntime. Pass the ONNX file as argv[1].
https://huggingface.co/onnx-community/depth-anything-v2-small/blob/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model.onnx
"""
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

assets = Path(__file__).resolve().parents[1] / "assets"
output = assets / "depth"
output.mkdir(exist_ok=True)
options = ort.SessionOptions()
options.intra_op_num_threads = 4
session = ort.InferenceSession(sys.argv[1], options, providers=["CPUExecutionProvider"])
for name in ("balcony", "test-bench", "reflections"):
    photo = Image.open(assets / "photos" / f"{name}.webp").convert("RGB")
    size = tuple(round(side * 37 / min(photo.size)) * 14 for side in photo.size)
    rgb = np.asarray(photo.resize(size, Image.Resampling.BICUBIC)) / 255
    normalized = (rgb - [.485, .456, .406]) / [.229, .224, .225]
    tensor = normalized.transpose(2, 0, 1)[None].astype(np.float32)
    depth = session.run(None, {session.get_inputs()[0].name: tensor})[0].squeeze()
    # Near is bright. Each scene has its own relative scale.
    low, high = np.percentile(depth, [.5, 99.5])
    values = np.clip((depth - low) / (high - low), 0, 1)
    Image.fromarray(np.uint8(values * 255)).save(output / f"{name}.png", optimize=True)
    print(name, depth.shape, low, high)
