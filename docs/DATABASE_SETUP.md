# Database Setup and Migration Guide

This guide will walk you through setting up and migrating your PostgreSQL database.

---

## Prerequisites

1. **PostgreSQL installed** (version 12+)
   - macOS: `brew install postgresql@14`
   - Linux: `sudo apt install postgresql postgresql-contrib`
   - Windows: Download from [postgresql.org](https://www.postgresql.org/download/windows/)

2. **Database created**
   - You can use a local PostgreSQL instance or a cloud service (Supabase, Neon, Railway, etc.)

3. **Environment variables configured**
   - `DATABASE_URL` in your `.env` file

---

## Step 1: Install Dependencies

First, make sure all dependencies are installed:

```bash
npm install
```

This will install:
- Prisma CLI
- Prisma Client
- tsx (for running seed scripts)
- All other project dependencies

---

## Step 2: Configure Database URL

Edit your `.env` file and set the `DATABASE_URL`:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/content_calendar?schema=public"
```

**For different providers:**

### Local PostgreSQL
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/content_calendar?schema=public"
```

### Supabase
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@db.xxxxx.supabase.co:5432/postgres?schema=public"
```

### Neon
```env
DATABASE_URL="postgresql://user:password@ep-xxxxx.us-east-2.aws.neon.tech/neondb?schema=public"
```

### Railway
```env
DATABASE_URL="postgresql://postgres:password@containers-us-west-xxx.railway.app:5432/railway?schema=public"
```

---

## Step 3: Create Database (if needed)

If you're using a local PostgreSQL instance, create the database:

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE content_calendar;

# Exit
\q
```

For cloud providers, the database is usually created automatically.

---

## Step 4: Generate Prisma Client

Generate the Prisma Client based on your schema:

```bash
npm run db:generate
```

This command:
- Reads `prisma/schema.prisma`
- Generates TypeScript types
- Creates Prisma Client

**Expected output:**
```
✔ Generated Prisma Client (5.7.1) to ./node_modules/.prisma/client
```

---

## Step 5: Push Schema to Database

Push your Prisma schema to the database (creates tables):

```bash
npm run db:push
```

This command:
- Creates all tables defined in `prisma/schema.prisma`
- Creates indexes and constraints
- Does NOT create migration files (use `db:migrate` for that)

**Expected output:**
```
✔ Your database is now in sync with your Prisma schema.
```

**Alternative: Use Migrations (Recommended for Production)**

For production, use migrations instead:

```bash
npm run db:migrate
```

This will:
- Create a migration file
- Apply the migration to your database
- Track migration history

**First migration:**
```bash
# This will prompt you to name the migration
npm run db:migrate

# Example: "init"
```

---

## Step 6: Seed the Database

Populate the database with sample data:

```bash
npm run db:seed
```

This command:
- Creates a default user
- Creates a subscription
- Creates 5 templates
- Creates sample posts for the next 2 weeks
- Creates a payment event

**Expected output:**
```
🌱 Starting database seed...
🧹 Cleaning existing data...
📝 Creating templates...
✅ Created 5 templates
👤 Creating user...
✅ Created user: default-user@example.com
💳 Creating subscription...
✅ Created subscription: clx...
📅 Generating content dates...
📝 Creating 14 posts...
✅ Created 14 posts
💳 Creating payment event...
✅ Created payment event
🎉 Database seed completed successfully!

📊 Summary:
- Users: 1
- Subscriptions: 1
- Templates: 5
- Posts: 14
- Payment Events: 1
```

---

## Step 7: Verify Setup

### Option 1: Check with Prisma Studio

Open Prisma Studio to view your data:

```bash
npm run db:studio
```

This opens a browser at `http://localhost:5555` where you can:
- View all tables
- See the seeded data
- Edit records
- Add new records

### Option 2: Test the API

Start your development server:

```bash
npm run dev
```

Visit `http://localhost:3000/calendar` and you should see:
- Calendar with posts
- Posts displayed in the grid
- Data from your database

---

## Complete Setup Workflow

Here's the complete workflow for a fresh setup:

```bash
# 1. Install dependencies
npm install

# 2. Set DATABASE_URL in .env file
# Edit .env and add your database connection string

# 3. Generate Prisma Client
npm run db:generate

# 4. Push schema to database
npm run db:push

# 5. Seed database with sample data
npm run db:seed

# 6. Start development server
npm run dev
```

---

## Troubleshooting

### Error: "Can't reach database server"

**Solution:**
1. Verify PostgreSQL is running:
   ```bash
   # macOS/Linux
   pg_isready
   
   # Or check service status
   brew services list  # macOS
   sudo systemctl status postgresql  # Linux
   ```

2. Check `DATABASE_URL` is correct
3. Verify database exists
4. Check firewall/network settings

---

### Error: "password authentication failed"

**Solution:**
1. Verify username and password in `DATABASE_URL`
2. Check PostgreSQL user permissions
3. If password has special characters, URL-encode them:
   - `@` → `%40`
   - `:` → `%3A`
   - `/` → `%2F`

---

### Error: "database does not exist"

**Solution:**
1. Create the database:
   ```bash
   psql -U postgres
   CREATE DATABASE content_calendar;
   \q
   ```

2. Or use an existing database name in `DATABASE_URL`

---

### Error: "relation does not exist"

**Solution:**
1. Run `npm run db:push` to create tables
2. Or run `npm run db:migrate` to apply migrations

---

### Error: "Prisma Client not generated"

**Solution:**
```bash
npm run db:generate
```

---

### Seed script fails

**Solution:**
1. Make sure database is set up:
   ```bash
   npm run db:push
   ```

2. Check database connection:
   ```bash
   # Test connection
   psql $DATABASE_URL
   ```

3. Verify Prisma Client is generated:
   ```bash
   npm run db:generate
   ```

---

## Database Commands Reference

| Command | Description |
|---------|-------------|
| `npm run db:generate` | Generate Prisma Client from schema |
| `npm run db:push` | Push schema to database (no migrations) |
| `npm run db:migrate` | Create and apply migrations |
| `npm run db:seed` | Seed database with sample data |
| `npm run db:studio` | Open Prisma Studio GUI |

---

## Production Deployment

For production, use migrations instead of `db:push`:

```bash
# 1. Create migration
npm run db:migrate

# 2. Apply migration in production
# (Usually done automatically by your hosting platform)

# 3. Seed database (optional)
npm run db:seed
```

**Important:**
- Never run `db:push` in production
- Always use migrations (`db:migrate`)
- Backup database before migrations
- Test migrations in staging first

---

## Resetting Database

To reset and reseed the database:

```bash
# Option 1: Drop and recreate (careful!)
# This will delete all data
psql -U postgres -d content_calendar -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

# Then run setup again
npm run db:push
npm run db:seed

# Option 2: Use Prisma Studio
# Open Prisma Studio and manually delete records
npm run db:studio
```

---

## Next Steps

After setting up the database:

1. ✅ Verify data in Prisma Studio
2. ✅ Test the calendar page at `/calendar`
3. ✅ Check API endpoints are working
4. ✅ Start building features!

---

For more information:
- [Prisma Documentation](https://www.prisma.io/docs)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Database URL Guide](./DATABASE_URL_GUIDE.md)


