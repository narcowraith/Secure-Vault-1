# Vault-7 Deployment Guide

This guide explains how to run Vault-7 on your MacBook or Ubuntu VPS.

## Prerequisites

- **Node.js 20+** - Required for the server
- **PostgreSQL 14+** - Required for the database
- **npm** - Node package manager

## Setup Instructions

### 1. Clone/Download the Project

Copy all project files to your local machine or VPS.

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up PostgreSQL Database

**On macOS (using Homebrew):**
```bash
brew install postgresql@14
brew services start postgresql@14
createdb vault7
```

**On Ubuntu:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo -u postgres createdb vault7
sudo -u postgres createuser --interactive
```

### 4. Configure Environment Variables

Create a `.env` file in the project root:

```bash
DATABASE_URL=postgresql://username:password@localhost:5432/vault7
SESSION_SECRET=your-secure-random-secret-key-at-least-64-characters
NODE_ENV=production
```

Generate a secure session secret:
```bash
openssl rand -hex 64
```

### 5. Initialize the Database

Run database migrations:
```bash
npm run db:push
```

### 6. Build the Application

```bash
npm run build
```

### 7. Start the Server

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The application will be available at `http://localhost:5000`

## Production Deployment (Ubuntu VPS)

### Using PM2 (Recommended)

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start npm --name "vault7" -- start

# Enable startup on reboot
pm2 startup
pm2 save
```

### Using systemd

Create `/etc/systemd/system/vault7.service`:

```ini
[Unit]
Description=Vault-7 Secure File Storage
After=network.target postgresql.service

[Service]
Type=simple
User=your-username
WorkingDirectory=/path/to/vault7
ExecStart=/usr/bin/npm start
Restart=on-failure
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

Then enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable vault7
sudo systemctl start vault7
```

### Nginx Reverse Proxy (Optional)

For HTTPS and domain support, create `/etc/nginx/sites-available/vault7`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/vault7 /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

For SSL, use Certbot:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Security Notes

1. **Always use HTTPS in production** - Required for WebAuthn/FIDO2
2. **Use strong session secrets** - Generate with `openssl rand -hex 64`
3. **Keep PostgreSQL secure** - Use strong passwords, limit network access
4. **Regular backups** - Back up your PostgreSQL database regularly
5. **Firewall** - Only expose ports 80/443, keep 5000 internal

## Hardware Key Requirements

This application uses WebAuthn/FIDO2 for authentication. You need:
- A hardware security key (Trezor, YubiKey, etc.)
- A browser that supports WebAuthn (Chrome, Firefox, Safari, Edge)
- **HTTPS is required** for WebAuthn in production (localhost works for development)

## Troubleshooting

**"WebAuthn not supported"**
- Ensure you're using HTTPS or localhost
- Check browser compatibility

**Database connection errors**
- Verify DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check firewall settings

**Session issues**
- Verify SESSION_SECRET is set
- Check cookie settings match your domain
