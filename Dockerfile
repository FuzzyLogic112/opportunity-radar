FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY core core
COPY --from=web /web/dist web-dist
COPY bootstrap.py daily.py manage.py radar_base.py sources.py collect.py extra_cn.py extra_global.py extra_east.py verify_details.py LICENSE ./
CMD ["python","-m","uvicorn","backend.asgi:application","--host","0.0.0.0","--port","8876","--no-access-log"]
