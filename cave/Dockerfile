FROM python:3.13-alpine
RUN pip install --no-cache-dir paho-mqtt==2.1.0 Pillow==13.0.0
WORKDIR /app
COPY cookbook.py photos.py server.py seed.json ./
COPY dist ./dist
CMD ["python", "-u", "server.py"]
