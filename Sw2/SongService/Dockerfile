FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    gcc \
    default-libmysqlclient-dev \
    libpq-dev \
    pkg-config \
    python3-dev \
    build-essential \
    dos2unix \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

RUN pip install --upgrade pip
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN dos2unix /app/docker-entrypoint.sh \
    && chmod +x /app/docker-entrypoint.sh

ENV FLASK_APP=app.py
ENV FLASK_ENV=production

EXPOSE 5001
RUN chmod +x /app/docker-entrypoint.sh
CMD ["bash", "docker-entrypoint.sh"]