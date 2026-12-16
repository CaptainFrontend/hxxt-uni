FROM python:3.11-slim

WORKDIR /app
COPY app ./app
COPY tests ./tests
COPY requirements.txt ./

ENV PYTHONPATH=/app
ENV AVATAR_HOST=0.0.0.0
ENV AVATAR_PORT=3200

EXPOSE 3200
CMD ["python", "-m", "app.server"]
