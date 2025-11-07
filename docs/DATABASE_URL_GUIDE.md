# DATABASE_URL Format Guide

This document explains the format and components of the `DATABASE_URL` environment variable for PostgreSQL.

---

## Format

```
postgresql://USERNAME:PASSWORD@HOST:PORT/DATABASE_NAME?schema=public
```

---

## Components Breakdown

### 1. Protocol
```
postgresql://
```
**Required**: Yes  
**Value**: Always `postgresql://` for PostgreSQL databases

---

### 2. Username
```
USERNAME
```
**Required**: Yes  
**Description**: Your PostgreSQL database username

**Examples**:
- `postgres` (default PostgreSQL user)
- `myuser`
- `admin`

---

### 3. Password
```
PASSWORD
```
**Required**: Yes  
**Description**: Your PostgreSQL database password

**Important**: 
- If password contains special characters, URL-encode them
- Special characters to encode: `@`, `:`, `/`, `?`, `#`, `[`, `]`
- Example: `myp@ss` becomes `myp%40ss`

**Examples**:
- `mypassword`
- `p@ssw0rd` → `p%40ssw0rd` (URL-encoded)

---

### 4. Host
```
HOST
```
**Required**: Yes  
**Description**: Database server hostname or IP address

**Examples**:
- `localhost` (local database)
- `127.0.0.1` (local IP)
- `db.example.com` (remote server)
- `aws-rds-instance.region.rds.amazonaws.com` (AWS RDS)
- `your-project.supabase.co` (Supabase)

---

### 5. Port
```
PORT
```
**Required**: Yes  
**Description**: PostgreSQL server port

**Default**: `5432` (standard PostgreSQL port)

**Examples**:
- `5432` (default)
- `5433` (if using custom port)

---

### 6. Database Name
```
DATABASE_NAME
```
**Required**: Yes  
**Description**: Name of the specific database to connect to

**Examples**:
- `content_calendar`
- `myapp_db`
- `production_db`

---

### 7. Query Parameters
```
?schema=public
```
**Required**: Yes (for Prisma)  
**Description**: Prisma requires `schema=public` parameter

**Value**: Always `schema=public` for Prisma

---

## Complete Examples

### Local Development

```env
# Default PostgreSQL installation
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"

# Custom username
DATABASE_URL="postgresql://myuser:mypassword@localhost:5432/content_calendar?schema=public"

# Custom port
DATABASE_URL="postgresql://postgres:password@localhost:5433/content_calendar?schema=public"
```

---

### Cloud Database Services

#### Supabase
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@db.xxxxx.supabase.co:5432/postgres?schema=public"
```
**How to get**:
1. Go to Supabase Dashboard → Project Settings → Database
2. Copy "Connection string" → "URI"
3. Replace `[YOUR-PASSWORD]` with your database password

---

#### Neon (Serverless Postgres)
```env
DATABASE_URL="postgresql://user:password@ep-xxxxx.us-east-2.aws.neon.tech/neondb?schema=public"
```
**How to get**:
1. Go to Neon Dashboard → Project
2. Copy "Connection string"
3. Use the connection string as-is

---

#### Railway
```env
DATABASE_URL="postgresql://postgres:password@containers-us-west-xxx.railway.app:5432/railway?schema=public"
```
**How to get**:
1. Go to Railway Dashboard → Project → Database
2. Copy "Postgres Connection URL"

---

#### AWS RDS
```env
DATABASE_URL="postgresql://admin:password@your-instance.region.rds.amazonaws.com:5432/content_calendar?schema=public"
```
**How to get**:
1. Go to AWS RDS Console
2. Select your database instance
3. Copy "Endpoint" and use with your credentials

---

#### Heroku Postgres
```env
DATABASE_URL="postgresql://user:password@ec2-xxx-xxx-xxx.compute-1.amazonaws.com:5432/database?schema=public"
```
**How to get**:
1. Go to Heroku Dashboard → App → Settings
2. Click "Reveal Config Vars"
3. Copy `DATABASE_URL` value

---

#### Render
```env
DATABASE_URL="postgresql://user:password@dpg-xxxxx-a.oregon-postgres.render.com/content_calendar?schema=public"
```
**How to get**:
1. Go to Render Dashboard → Database
2. Copy "Internal Database URL" or "External Database URL"

---

## Special Characters in Password

If your password contains special characters, you need to URL-encode them:

| Character | URL-Encoded |
|-----------|------------|
| `@` | `%40` |
| `:` | `%3A` |
| `/` | `%2F` |
| `?` | `%3F` |
| `#` | `%23` |
| `[` | `%5B` |
| `]` | `%5D` |
| `%` | `%25` |
| `&` | `%26` |
| `=` | `%3D` |
| `+` | `%2B` |
| ` ` (space) | `%20` |

### Example with Special Characters

**Original password**: `p@ssw0rd!123`

**URL-encoded password**: `p%40ssw0rd%21123`

**Full DATABASE_URL**:
```env
DATABASE_URL="postgresql://postgres:p%40ssw0rd%21123@localhost:5432/content_calendar?schema=public"
```

**Online URL Encoder**: https://www.urlencoder.org/

---

## Common Patterns

### Pattern 1: Local PostgreSQL
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"
```

### Pattern 2: Docker PostgreSQL
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"
```
(If PostgreSQL is running in Docker, use `localhost` if port is mapped)

### Pattern 3: Remote Database
```env
DATABASE_URL="postgresql://user:password@db.example.com:5432/content_calendar?schema=public"
```

### Pattern 4: Cloud Database (Supabase/Neon/etc.)
```env
DATABASE_URL="postgresql://postgres:password@host.provider.com:5432/database?schema=public"
```

---

## Verification

### Test Connection

```bash
# Using psql command line
psql "postgresql://postgres:password@localhost:5432/content_calendar?schema=public"

# Or test with Prisma
npx prisma db pull
```

### Common Errors

**Error**: `Can't reach database server`
- Check host/port is correct
- Verify database is running
- Check firewall settings

**Error**: `password authentication failed`
- Verify username/password
- Check if password needs URL-encoding

**Error**: `database "xxx" does not exist`
- Create database first: `CREATE DATABASE content_calendar;`
- Or use existing database name

---

## Setting Up Local PostgreSQL

### 1. Install PostgreSQL

**macOS**:
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Linux (Ubuntu/Debian)**:
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

**Windows**:
- Download from: https://www.postgresql.org/download/windows/
- Install and follow setup wizard

### 2. Create Database

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE content_calendar;

# Create user (optional)
CREATE USER myuser WITH PASSWORD 'mypassword';
GRANT ALL PRIVILEGES ON DATABASE content_calendar TO myuser;

# Exit
\q
```

### 3. Set DATABASE_URL

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"
```

### 4. Test with Prisma

```bash
# Generate Prisma Client
npm run db:generate

# Push schema to database
npm run db:push

# Or run migrations
npm run db:migrate
```

---

## Quick Reference

| Component | Example | Required |
|-----------|---------|----------|
| Protocol | `postgresql://` | ✅ |
| Username | `postgres` | ✅ |
| Password | `password` | ✅ |
| Host | `localhost` | ✅ |
| Port | `5432` | ✅ |
| Database | `content_calendar` | ✅ |
| Schema | `?schema=public` | ✅ (for Prisma) |

**Full Format**:
```
postgresql://USERNAME:PASSWORD@HOST:PORT/DATABASE?schema=public
```

---

## Security Notes

1. **Never commit DATABASE_URL to version control**
   - Already in `.gitignore`
   - Use environment variables

2. **Use different databases for dev/prod**
   - Development: Local or test database
   - Production: Production database

3. **Use strong passwords**
   - Minimum 12 characters
   - Mix of letters, numbers, symbols

4. **Restrict database access**
   - Use firewall rules
   - Limit IP access in production
   - Use SSL connections for remote databases

---

## Troubleshooting

### Connection Refused
- Check PostgreSQL is running: `pg_isready`
- Verify port is correct (default: 5432)
- Check firewall settings

### Authentication Failed
- Verify username/password
- Check `pg_hba.conf` settings
- Ensure user has proper permissions

### Database Does Not Exist
- Create database: `CREATE DATABASE content_calendar;`
- Or use existing database name

### SSL Required
Some cloud databases require SSL. Add SSL parameter:
```env
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public&sslmode=require"
```

---

For more information:
- [PostgreSQL Connection Strings](https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNSTRING)
- [Prisma Connection URLs](https://www.prisma.io/docs/concepts/database-connectors/postgresql#connection-url)


