# Build from the code/ folder so the iFixit guides in data/raw can be copied in:
#   docker build -f backend/Dockerfile -t repairflow-backend .
FROM python:3.11-slim

WORKDIR /app/backend

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ /app/backend/
COPY data/raw/ /app/data/raw/

EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
