FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci
COPY . .
# Shown on the rules page. A public site has to say how to reach whoever runs it.
ARG VITE_CONTACT_EMAIL
RUN test -n "$VITE_CONTACT_EMAIL" || (echo "Set the VITE_CONTACT_EMAIL variable, then deploy again." && exit 1)
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/client/dist client/dist
COPY --from=build /app/server/package.json server/
COPY --from=build /app/server/dist server/dist
# Node directly, not npm, so that it hears the signal to shut down.
CMD ["node", "server/dist/index.js"]
