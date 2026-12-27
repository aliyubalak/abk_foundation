FROM node:24-bookworm-slim
WORKDIR /app
COPY dist/ ./dist/
COPY static/ ./static/
RUN mkdir -p /app/data && chown node:node /app/data && chmod 700 /app/data
ENV NODE_ENV=production ABK_DATA_DIR=/app/data ABK_BIND_ALL=1 PORT=3210 ABK_PUBLIC=0
USER node
VOLUME ["/app/data"]
EXPOSE 3210
CMD ["node","dist/server.cjs"]
