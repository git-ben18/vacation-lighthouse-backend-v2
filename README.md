# Vacation Lighthouse Admin API (local filesystem)

Implements:
- POST /admin/auth/login
- POST /admin/auth/logout
- GET  /admin/auth/verify
- CRUD for markdown posts:
  - POST   /admin/blogs
  - PUT    /admin/blogs/:id
  - DELETE /admin/blogs/:id
  - GET    /admin/blogs/:id
  - GET    /admin/blogs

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

Notes:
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
