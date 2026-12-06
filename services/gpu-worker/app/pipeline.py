"""Génération TRELLIS.2 : photo(s) d'un plat → .glb (seul fichier dépendant du modèle).

API d'après le README de microsoft/TRELLIS.2 (Trellis2ImageTo3DPipeline,
o_voxel.postprocess.to_glb). Les paramètres non documentés (graine, multi-images) sont
détectés à l'exécution pour rester compatibles avec les versions du dépôt.
"""

from __future__ import annotations

import inspect
import io
import os
import tempfile
import time
from dataclasses import dataclass
from typing import Callable

os.environ.setdefault("OPENCV_IO_ENABLE_OPENEXR", "1")
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

from PIL import Image  # noqa: E402

GLB_MAX_BYTES = 15 * 1024 * 1024

Progress = Callable[[int, int | None], None]


class GenerationError(Exception):
    """Échec avec un code stable, transmis à l'app web (majuscules, chiffres, « _ »)."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass
class Trellis:
    pipeline: object
    texture_size: int
    decimation_target: int
    # Durée moyenne observée d'une génération (secondes), pour l'estimation du temps restant.
    average_seconds: float = 120.0

    @classmethod
    def load(cls, model_id: str, texture_size: int, decimation_target: int) -> "Trellis":
        from trellis2.pipelines import Trellis2ImageTo3DPipeline

        pipeline = Trellis2ImageTo3DPipeline.from_pretrained(model_id)
        pipeline.cuda()
        return cls(pipeline, texture_size, decimation_target)

    def _run(self, images: list[Image.Image], seed: int):
        import torch

        torch.manual_seed(seed)
        params = inspect.signature(self.pipeline.run).parameters
        kwargs = {"seed": seed} if "seed" in params else {}
        run_multi = getattr(self.pipeline, "run_multi_image", None)
        if len(images) > 1 and callable(run_multi):
            return run_multi(images, **kwargs)
        return self.pipeline.run(images[0], **kwargs)

    def generate(self, photos: list[bytes], seed: int, progress: Progress) -> bytes:
        import torch

        started = time.monotonic()
        try:
            images = [Image.open(io.BytesIO(data)).convert("RGBA") for data in photos]
        except Exception as error:  # image illisible
            raise GenerationError("INVALID_IMAGE") from error

        progress(10, int(self.average_seconds))
        try:
            meshes = self._run(images, seed)
            if not meshes:
                raise GenerationError("NO_OBJECT")
            mesh = meshes[0]
            progress(70, int(self.average_seconds * 0.3))
            mesh.simplify(16777216)  # limite de nvdiffrast (README TRELLIS.2)

            import o_voxel

            glb = o_voxel.postprocess.to_glb(
                vertices=mesh.vertices,
                faces=mesh.faces,
                attr_volume=mesh.attrs,
                coords=mesh.coords,
                attr_layout=mesh.layout,
                voxel_size=mesh.voxel_size,
                aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
                decimation_target=self.decimation_target,
                texture_size=self.texture_size,
                remesh=True,
                remesh_band=1,
                remesh_project=0,
                verbose=False,
            )
            progress(90, 15)
            with tempfile.TemporaryDirectory() as folder:
                path = os.path.join(folder, "model.glb")
                glb.export(path, extension_webp=True)
                with open(path, "rb") as handle:
                    data = handle.read()
        except GenerationError:
            raise
        except torch.cuda.OutOfMemoryError as error:
            raise GenerationError("OUT_OF_MEMORY") from error
        except Exception as error:
            raise GenerationError("GENERATION_FAILED") from error
        finally:
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

        if len(data) > GLB_MAX_BYTES:
            raise GenerationError("MODEL_TOO_LARGE")
        elapsed = time.monotonic() - started
        self.average_seconds = 0.7 * self.average_seconds + 0.3 * elapsed
        return data
