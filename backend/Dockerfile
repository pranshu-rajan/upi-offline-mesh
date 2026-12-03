FROM python:3.11-slim

WORKDIR /app

# Create non-root user for security
RUN groupadd -r upi && useradd -r -g upi upi

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN chown -R upi:upi /app
USER upi

EXPOSE 8000
ENV PORT=8000
ENV PYTHONUNBUFFERED=1

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
