# Optional full-stack Node 20 + Python 3.11 container (includes PaddleOCR PP-OCRv5 & YOLOv11)
FROM node:20-bookworm-slim AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --no-frozen-lockfile

RUN python3 -m venv /app/.venv \
    && /app/.venv/bin/pip install --no-cache-dir \
       paddleocr==3.4.0 paddlepaddle==3.3.0 ultralytics==8.4.14 \
       opencv-python-headless pillow pypdfium2 scikit-learn

COPY . .
RUN pnpm build

ENV NODE_ENV=production
ENV DB_SSL=true
ENV PYTHON_PATH=/app/.venv/bin/python
EXPOSE 8080

CMD ["pnpm", "start"]
