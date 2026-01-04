#!/bin/bash
# Database Migration Script: SQLite to PostgreSQL (Neon)
# This script helps migrate your local SQLite data to Neon PostgreSQL

set -e

echo "🗄️  Mariner Database Migration"
echo "=============================="
echo ""

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "❌ .env.local not found. Please create it first."
    echo "   cp .env.example .env.local"
    exit 1
fi

# Check for DATABASE_URL
if ! grep -q "postgresql://" .env.local; then
    echo "❌ DATABASE_URL doesn't look like a PostgreSQL connection string."
    echo ""
    echo "To set up Neon PostgreSQL:"
    echo "1. Go to https://neon.tech and create a free account"
    echo "2. Create a new project (e.g., 'mariner')"
    echo "3. Copy the connection strings to .env.local:"
    echo ""
    echo '   DATABASE_URL="postgresql://user:pass@host/db?sslmode=require"'
    echo '   DIRECT_URL="postgresql://user:pass@host/db?sslmode=require"'
    echo ""
    exit 1
fi

echo "✅ PostgreSQL connection found"
echo ""

# Generate Prisma client
echo "📦 Generating Prisma client..."
npx prisma generate

# Push schema to database
echo ""
echo "📤 Pushing schema to database..."
npx prisma db push

echo ""
echo "✅ Database migration complete!"
echo ""
echo "Next steps:"
echo "1. Run 'npm run dev' to start the app"
echo "2. Create a new account (existing SQLite users won't migrate)"
echo ""
