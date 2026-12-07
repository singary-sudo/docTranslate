# DocBridge — single-container deployment (API + built PWA on one origin)
#
#   docker build -t docbridge .
#   docker run -p 8080:80 -e DEMO_TOKEN=change-me -e LLM_API_KEY=... docbridge
#   open http://localhost:8080/app/
#
# Environment variables (no .env file needed):
#   DB_DRIVER=mysql|sqlite, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS
#   LLM_BASE_URL, LLM_MODEL, LLM_API_KEY, LLM_MAX_TOKENS, LLM_VENDOR
#   DEMO_TOKEN

# ---------- stage 1: build the Angular PWA into backend/public/app ----------
FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --no-fund --no-audit
COPY frontend ./frontend
COPY backend ./backend
RUN cd frontend && npm run build:deploy

# ---------- stage 2: PHP 8.2 + Apache + mPDF -------------------------------
FROM php:8.2-apache

RUN docker-php-ext-install pdo_mysql pdo_sqlite mbstring gd \
    && a2enmod rewrite headers \
    && sed -ri 's!/var/www/html!/var/www/html/public!g' \
        /etc/apache2/sites-available/000-default.conf /etc/apache2/apache2.conf

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY backend /var/www/html
COPY --from=web /app/backend/public/app /var/www/html/public/app

RUN composer install --no-dev --no-interaction --no-progress --optimize-autoloader \
    && mkdir -p /var/www/html/../database /tmp/mpdf \
    && chown -R www-data:www-data /var/www/html/../database /tmp/mpdf /var/www/html

ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
EXPOSE 80
