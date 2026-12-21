# ==========================================
# STAGE 1: Build the React Application
# ==========================================
FROM node:20-alpine AS build

WORKDIR /app

# Install deps first so this layer is cached when only source changes.
COPY package*.json ./
RUN npm ci --ignore-scripts

# Vite bakes VITE_* vars into the bundle at build time, not runtime.
# Pass them on the docker build command:
#   docker build \
#     --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
#     --build-arg VITE_SUPABASE_ANON_KEY=eyJhbGci... \
#     -t gallery .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

COPY . .
RUN npm run build


# ==========================================
# STAGE 2: Serve the App with Nginx
# ==========================================
FROM nginx:alpine

# Copy our custom Nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the compiled static files from the build stage into Nginx
COPY --from=build /app/dist /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]