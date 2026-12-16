# MyHub

MyHub is an existing Laravel 12 application with a React Native Expo companion app. Both clients use the same Laravel API and configured database; the mobile app stores Sanctum bearer tokens with Expo SecureStore.

## Backend setup

### Requirements

- PHP 8.2+ with the PDO MySQL extension
- Composer
- MySQL 8+ (or a compatible MySQL server)
- Node.js and npm for the Laravel web assets

1. Install PHP dependencies and create the local environment file:

   ```sh
   composer install
   copy .env.example .env
   php artisan key:generate
   ```

   On macOS/Linux, replace `copy` with `cp`.

2. Create a MySQL database (for example, `myhub`) and set `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in `.env`. Keep credentials out of source control.

3. Apply migrations and prepare public profile-photo storage:

   ```sh
   php artisan migrate
   php artisan storage:link
   ```

   The nullable profile photo migration preserves existing profile records. Uploaded images are limited to 5 MB and stored on Laravel's public disk under `storage/app/public/profiles`.

4. Optionally create the admin account. Set `MYHUB_ADMIN_PASSWORD` in `.env`, then run:

   ```sh
   php artisan db:seed
   ```

   The seeder's admin username and email are documented in [mobile/README.md](./mobile/README.md). Never commit the admin password.

5. Start Laravel on the LAN interface for phone testing:

   ```sh
   php artisan serve --host=0.0.0.0
   ```

   For the web assets, run `npm install` and `npm run build` at the repository root.

## Expo mobile setup

1. Install mobile dependencies:

   ```sh
   cd mobile
   npm install
   cd ..
   ```

2. Configure the API URL before starting Expo. Set `EXPO_PUBLIC_API_URL` to the Laravel machine's reachable LAN IP and include `/api`. From the repository root, start the mobile project with `npm run mobile`:

   ```powershell
   npm run mobile
   ```

   This root script runs Expo with `mobile/` as the project directory. The local `mobile/.env` file sets `EXPO_PUBLIC_API_URL`; update it to the computer's current Wi-Fi IPv4 address if the network changes. Find the address with `ipconfig`. Alternatively, override it in PowerShell with `$env:EXPO_PUBLIC_API_URL = "http://YOUR_WIFI_IP:8000/api"`. If you previously set a stale PowerShell override, clear it with `Remove-Item Env:EXPO_PUBLIC_API_URL` before using the `.env` value. On computers with VPN or virtual adapters, Expo's detected host can be wrong. Keep the phone and computer on the same network and allow port 8000 through the firewall. `localhost` only works for a simulator/emulator; do not use it for a physical phone.

3. Scan the Expo QR code with Expo Go. The app includes login/registration, persistent secure sessions, role-aware dashboards, profile photo selection, profile editing, and pet/business list, detail, and write screens.

## Authentication and password policy

Register with `POST /api/register`, or log in with `POST /api/login`. Successful responses include a Sanctum bearer token and safe user fields. Send the token as `Authorization: Bearer <token>` for protected endpoints. The Expo app stores it with `expo-secure-store`, restores the session on launch, and revokes the current token on logout. The existing cookie/session web authentication remains available.

New passwords must be at least 8 characters, include at least one symbol, and be repeated in `password_confirmation`. Registration always assigns the regular `user` role. Login continues to accept previously created credentials.

## API reference

All routes are prefixed with `/api`. Requests and responses use JSON except profile photo uploads, which use `multipart/form-data`. Include `Accept: application/json`; protected routes also require `Authorization: Bearer <token>`.

| Method | URL | Auth | Description / request |
|---|---|---|---|
| POST | `/api/register` | Public | Create an account. JSON: `{"name":"Sam","username":"sam","email":"sam@example.com","password":"...","password_confirmation":"..."}` |
| POST | `/api/login` | Public | Login. JSON: `{"username":"sam","password":"..."}` |
| POST | `/api/logout` | Sanctum | Revoke the current bearer token. |
| GET | `/api/user` | Sanctum | Return the authenticated user's safe account fields. |
| GET | `/api/users` | Sanctum | List other users for co-owner selection. |
| GET | `/api/pets` | Sanctum | List the authenticated user's pets. |
| POST | `/api/pets` | Sanctum | Create an owned pet. JSON: `{"name":"Milo","type":"Cat","description":"Optional"}` |
| GET | `/api/pets/{id}` | Sanctum | Read an owned pet. |
| PUT/PATCH | `/api/pets/{id}` | Sanctum | Update an owned pet; accepts `name`, `type`, and/or `description`. |
| DELETE | `/api/pets/{id}` | Sanctum | Delete an owned pet; returns `204 No Content`. |
| GET | `/api/profile` | Sanctum | Read the caller's profile, or `{"data":null}` if none exists. |
| POST | `/api/profile` | Sanctum | Create a profile. Multipart fields: `last_name`, `birth_date` (`YYYY-MM-DD`), `bio`, optional `photo` image. |
| PUT/PATCH | `/api/profile` | Sanctum | Update profile fields and optionally replace `photo`. Expo sends multipart as POST with `_method=PATCH`. Responses include `photo_url` or `null`. |
| GET | `/api/businesses` | Sanctum | List the caller's business memberships and owners. |
| POST | `/api/businesses` | Sanctum | Create a business. JSON: `{"name":"Shop","description":"Description","owner_id":123}` (`owner_id` optional). |
| GET | `/api/businesses/{id}` | Sanctum | Read a business the caller belongs to. |
| PUT/PATCH | `/api/businesses/{id}` | Sanctum | Update an active membership's business name and/or description. |
| PATCH | `/api/businesses/{id}/status` | Sanctum | Set the caller's membership status with `{"active":true}` or `false`. |
| DELETE | `/api/businesses/{id}` | Sanctum | Leave an active business; does not delete the shared record. |
| GET | `/api/admin/stats` | Admin | Read aggregate counts. |
| GET | `/api/admin/users` | Admin | Read user summary records. |
| GET | `/api/admin/pets` | Admin | Read pet summary records. |
| GET | `/api/admin/businesses` | Admin | Read business summary records. |

Example successful login response:

```json
{
  "token": "1|<issued-token>",
  "token_type": "Bearer",
  "user": {
    "id": 1,
    "name": "Sam",
    "username": "sam",
    "email": "sam@example.com",
    "role": "user"
  }
}
```

Example pet-list response:

```json
{
  "data": [
    {
      "id": 12,
      "user_id": 1,
      "name": "Milo",
      "type": "Cat",
      "description": null
    }
  ]
}
```

For profile images, send the profile fields and `photo` as multipart form data. For example:

```sh
curl -X POST "http://192.168.1.20:8000/api/profile" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer <token>" \
  -F "last_name=Example" \
  -F "birth_date=2000-01-31" \
  -F "bio=Hello from MyHub" \
  -F "photo=@profile.jpg"
```

The profile response includes `photo_url` as an absolute URL reachable at the host used for the API request.

Example profile response:

```json
{
  "data": {
    "id": 4,
    "first_name": "Sam",
    "last_name": "Example",
    "birth_date": "2000-01-31",
    "bio": "Hello from MyHub",
    "photo_url": "http://192.168.1.20:8000/storage/profiles/example.jpg"
  }
}
```

List and resource reads/writes return `200 OK`, creates return `201 Created`, logout returns `200 OK`, and successful deletes return `204 No Content`. Invalid credentials or missing/invalid bearer authentication return `401 Unauthorized`; validation errors (including duplicate account data, weak/mismatched passwords, invalid photos, and invalid form values) return `422 Unprocessable Entity` with Laravel's `{"message":"...","errors":{"field":["..."]}}` format. Out-of-scope or missing records return `404 Not Found`; non-admin access to admin-only endpoints returns `403 Forbidden`.

## Testing

Run the Laravel feature suite with:

```sh
php artisan test
```

Tests use in-memory SQLite; set the application's `.env` to MySQL for normal web/mobile operation. Start Laravel and Expo separately for end-to-end testing on a device.
