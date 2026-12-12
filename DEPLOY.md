# Production Deployment Guide (iOS PWA)

iOS PWA **requires HTTPS**. This guide covers production deployment with automatic HTTPS.

## Quick Options

### Option 1: Caddy (Easiest - Auto HTTPS)
```bash
# Install Caddy
# Windows: scoop install caddy
# macOS: brew install caddy
# Linux: apt install caddy

# Run with Caddyfile (see below)
caddy run --config Caddyfile
```

### Option 2: nginx + Let's Encrypt (Standard)
```bash
# Install nginx + certbot
# Configure nginx.conf (see below)
# Run: certbot --nginx -d yourdomain.com
```

### Option 3: Cloudflare Tunnel (Free, No Port Forwarding)
```bash
# Install cloudflared
cloudflared tunnel --url http://localhost:8787
# Gives you a https://xxx.trycloudflare.com URL instantly
```