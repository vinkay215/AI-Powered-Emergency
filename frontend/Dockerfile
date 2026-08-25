# Placeholder – run create-next-app before building Docker image.
# See frontend/README.md for setup steps.

FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
