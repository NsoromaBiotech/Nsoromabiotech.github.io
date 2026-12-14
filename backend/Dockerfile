FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 NSOROMA_DEBUG=false
WORKDIR /app
COPY requirements.lock.txt ./
RUN pip install --no-cache-dir -r requirements.lock.txt
COPY . .
RUN NSOROMA_DEBUG=true python manage.py collectstatic --noinput && useradd --system --uid 10001 app && mkdir -p data && chown -R app:app /app
USER app
EXPOSE 8000
CMD ["gunicorn", "nsoroma_backend.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "2", "--timeout", "60"]
