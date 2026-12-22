FROM python:3.13-alpine
RUN pip install --no-cache-dir paho-mqtt==2.1.0
WORKDIR /app
COPY server.py seed.json ./
COPY dist ./dist
CMD ["python", "-u", "server.py"]
