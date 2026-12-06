# Worker GPU TRELLIS.2 (Linux, GPU NVIDIA ≥ 24 Go de VRAM : A100, H100, L40S, RTX 4090/5090…).
# Construction : docker build -t ar-menu-gpu-worker services/gpu-worker
FROM pytorch/pytorch:2.6.0-cuda12.4-cudnn9-devel

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/models/huggingface \
    OPENCV_IO_ENABLE_OPENEXR=1 \
    PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True

RUN apt-get update && apt-get install -y --no-install-recommends \
        git libgl1 libglib2.0-0 libjpeg-dev build-essential ninja-build \
    && rm -rf /var/lib/apt/lists/*

# TRELLIS.2 à une révision FIXE (mettre à jour volontairement, après un essai).
ARG TRELLIS_REF=main
RUN git clone --recursive https://github.com/microsoft/TRELLIS.2.git /opt/trellis2 \
    && cd /opt/trellis2 && git checkout "$TRELLIS_REF" \
    && bash -c ". ./setup.sh --basic --flash-attn --nvdiffrast --nvdiffrec --cumesh --o-voxel --flexgemm"
ENV PYTHONPATH=/opt/trellis2

WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY start_server.sh worker.py requirements-pyworker.txt ./

# Optionnel : précharger les poids dans l'image (démarrage à froid plus court, image plus lourde).
ARG PRELOAD_WEIGHTS=0
RUN if [ "$PRELOAD_WEIGHTS" = "1" ]; then \
      python -c "from huggingface_hub import snapshot_download; snapshot_download('microsoft/TRELLIS.2-4B')"; \
    fi

# Utilisateur sans privilèges.
RUN useradd --create-home worker && mkdir -p /var/log/gpu-worker /models \
    && chown -R worker /var/log/gpu-worker /models /srv
USER worker

EXPOSE 18000
CMD ["bash", "start_server.sh"]
