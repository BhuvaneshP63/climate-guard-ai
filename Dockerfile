FROM node:22-alpine AS ui
WORKDIR /ui
COPY ClimateGuard/frontend/package*.json ./
RUN npm ci
COPY ClimateGuard/frontend/index.html ClimateGuard/frontend/vite.config.js ./
COPY ClimateGuard/frontend/src ./src
COPY ClimateGuard/frontend/public ./public
ARG VITE_GOOGLE_MAPS_API_KEY
RUN npm run build

FROM python:3.13-slim
WORKDIR /app/ml
COPY ClimateGuard/ml/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn==23.0.0
COPY ClimateGuard/ml/*.py ClimateGuard/ml/*.json ClimateGuard/ml/*.gz ./
COPY --from=ui /ui/dist /app/frontend/dist
CMD ["sh", "-c", "exec gunicorn --threads 8 --timeout 120 --bind 0.0.0.0:${PORT:-8080} serve_ui:app"]
