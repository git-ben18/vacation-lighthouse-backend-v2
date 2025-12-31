# Vacation Lighthouse Admin API (local filesystem)

Implements:
- POST /admin/auth/login
- POST /admin/auth/logout
- GET  /admin/auth/verify
- CRUD for markdown posts:
  - POST   /admin/blogs (requires auth)
  - PUT    /admin/blogs/:id (requires auth)
  - DELETE /admin/blogs/:id (requires auth)
  - GET    /admin/blogs/:id (requires auth)
  - GET    /admin/blogs (requires auth) - List all posts including drafts

**Note:** The admin endpoints require authentication. Make sure to include the JWT token in the Authorization header: `Authorization: Bearer <token>`

## Quickstart

```bash
npm install
cp .env.example .env
# edit .env (JWT_SECRET is required)
npm run dev
```

Health check:
- GET http://localhost:30051/health

Login:
- POST http://localhost:30051/admin/auth/login
  ```json
  { "username": "admin", "password": "change-me-now" }
  ```

## Creating Admin Users

If you need to create or update an admin user, use the provided script:

```bash
# Using npm script (recommended)
npm run create-admin -- --username admin --password yourpassword

# Or directly with node
node scripts/createAdmin.js --username admin --password yourpassword

# With additional options
npm run create-admin -- --username admin --password yourpassword --name "Admin Name" --email admin@example.com

# Or use environment variables
ADMIN_USERNAME=admin ADMIN_PASSWORD=yourpassword npm run create-admin
```

**Note:** The script will create a new user if it doesn't exist, or update the existing user if the username matches.

## Rebuilding the Posts Manifest

If you have existing markdown files in `content/posts` that aren't showing up, you need to rebuild the manifest:

```bash
# Using npm script (recommended)
npm run rebuild-manifest

# Or directly with node
node scripts/rebuildManifest.js
```

This script will:
- Scan `content/posts` for all `.md` files
- Extract slugs from filenames
- Add them to the manifest (without duplicates)
- Copy files to `public/content/posts` if they don't exist there

**Note:** The backend only returns posts that are listed in the manifest. If you have markdown files but they're not in the manifest, they won't appear in API responses.

## Frontend Integration with ngrok

When using ngrok to tunnel your backend, the CORS configuration automatically allows ngrok URLs if you have `localhost` configured. 

**Configuration options:**

1. **Single origin (default):**
   ```env
   CORS_ORIGIN=http://localhost:3000
   ```
   This will also automatically allow ngrok URLs.

2. **Multiple origins (comma-separated):**
   ```env
   CORS_ORIGIN=http://localhost:3000,https://yourdomain.com
   ```

3. **Allow all origins (development only):**
   ```env
   CORS_ORIGIN=*
   ```

**Setup with ngrok:**
1. Start your backend: `npm run dev` (runs on port 30051)
2. Start ngrok: `ngrok http 30051`
3. Your frontend can now connect to the ngrok URL
4. CORS will automatically allow requests from ngrok if `localhost` is in your CORS_ORIGIN

## Notes:
- On first run, if `data/admin-users.json` doesn't exist, it is created from ADMIN_* env vars.
- Posts are stored as markdown with YAML frontmatter in:
  - content/posts/{slug}.md
  - public/content/posts/{slug}.md
- Manifest list is stored at:
  - public/content/posts/posts-manifest.json

## Production
For production, replace the in-memory token blacklist with Redis/DB if you need server-side logout invalidation.


## Public endpoints (frontend blog)

- GET  /blogs/list
- GET  /blogs/:id
- GET  /blogs/slug/:slug
- POST /blogs/:id/like
- POST /blogs/:id/share
- GET  /blogs/:id/metrics

These read from the same markdown store but only return `isPublished=true` posts.

## Troubleshooting

### Admin endpoint returns no results

If `GET /admin/blogs` returns an empty array, check:

1. **Correct endpoint path**: The endpoint is `/admin/blogs` (plural), not `/admin/blog` (singular)
   - Note: `/admin/blog` now automatically redirects to `/admin/blogs`
2. **Authentication**: Ensure you're sending the JWT token in the Authorization header:
   ```
   Authorization: Bearer <your-jwt-token>
   ```
   - Check backend logs for authentication errors (look for `[AUTH]` messages)
3. **Manifest file**: The posts are loaded from `public/content/posts/posts-manifest.json`. If this file is empty or missing, no posts will be returned even if markdown files exist.
   - Check backend logs for `[listPosts]` messages to see manifest status
4. **Query parameters**: By default, `includeDrafts=true`. To exclude drafts, use `?includeDrafts=false`

### Diagnostic Endpoint

Use the diagnostic endpoint to check file paths and manifest status:

```bash
GET http://localhost:30051/admin/diagnostics
```

This will return:
- File paths being used
- Whether directories exist
- Manifest status and count
- Sample post files found

### Testing the admin endpoint

```bash
# 1. Login to get a token
curl -X POST http://localhost:30051/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"yourpassword"}'

# 2. Use the token to fetch posts
curl -X GET http://localhost:30051/admin/blogs \
  -H "Authorization: Bearer <token-from-step-1>"

# 3. Check diagnostics
curl -X GET http://localhost:30051/admin/diagnostics
```

### Common Issues

1. **401 Unauthorized**: 
   - Token not sent in Authorization header
   - Token expired or invalid
   - Check backend logs for `[AUTH]` messages

2. **Empty array returned**:
   - Manifest file is empty (no posts created yet)
   - Check diagnostics endpoint to verify
   - Create posts using `POST /admin/blogs`

3. **Backend reading from wrong location**:
   - Check diagnostics endpoint for actual paths
   - Verify `CONTENT_DIR` and `PUBLIC_CONTENT_DIR` env vars if using custom paths
