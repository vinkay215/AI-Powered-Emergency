FROM node:20.20.2-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --no-audit --no-fund \
    && sha256sum package-lock.json | awk '{print $1}' > node_modules/.package-lock.sha256

COPY docker-entrypoint.sh /usr/local/bin/frontend-entrypoint
RUN chmod +x /usr/local/bin/frontend-entrypoint

COPY . .

EXPOSE 3000

ENTRYPOINT ["frontend-entrypoint"]
CMD ["npm", "run", "dev"]
