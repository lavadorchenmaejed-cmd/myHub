# myHub mobile

Expo companion app for the Laravel API in this repository. It includes secure Sanctum token persistence, role-based dashboards, and profile, pet, and business screens.

## Requirements

- Node.js and npm
- The Laravel application running with its configured MySQL database and migrations
- Expo Go for device testing, or an Android/iOS development environment

## Setup

1. From the Laravel project root, install the mobile dependencies:

   ```sh
   cd mobile
   npm install
   ```

2. The app detects the Expo Go/Metro host and uses it for the Laravel API on port `8000`. Start Laravel so it listens on your LAN interface:

   ```sh
   php artisan serve --host=0.0.0.0
   ```

   The local `mobile/.env` file sets the API URL to the computer's Wi-Fi IPv4 address. Update it if that address changes. For a custom host/port, remote backend, or Expo tunnel, override the value with `EXPO_PUBLIC_API_URL` (include `/api`). Expo may select an unreachable VPN/virtual adapter address, so explicitly set the computer's Wi-Fi IPv4 address if requests time out. For example, in Windows PowerShell:

   ```powershell
   $env:EXPO_PUBLIC_API_URL = "http://192.168.1.20:8000/api"
   ```

   The phone and computer must be on the same reachable network; allow the development server through the local firewall as needed. Do not set the URL to `localhost` on a physical phone because it points to the phone itself.

3. Start Expo from the Laravel repository root with the project-specific script, or run Expo while inside `mobile/`. Do not run `npx expo start` from the Laravel root; that makes Metro look for a root-level `App.js` instead of `mobile/App.js`.

   ```sh
   cd ..
   npm run mobile
   ```

   Alternatively, from `mobile/`, run `npx expo start`. Scan the QR code with Expo Go, or launch an emulator from the Expo terminal.

The app stores the Sanctum token with `expo-secure-store`. Requests include `Accept: application/json`; authenticated requests also send `Authorization: Bearer <token>`. Requests time out after 15 seconds and show a connection message if Laravel cannot be reached. New mobile accounts must use a password of at least 8 characters containing a symbol and enter it again in the confirmation field.

Profile editing can select an image from the device photo library and upload it with the profile form. Run `php artisan storage:link` in the Laravel root for public photo URLs. The picker asks for photo-library permission when opened.

## Roles and admin access

Set a strong `MYHUB_ADMIN_PASSWORD` value in `.env`, then run `php artisan migrate --seed` from the Laravel project root to apply the role schema and seed the admin account. The seeded account uses username `admin` and email `admin@myhub.com`. Keep the password out of source control. Registration always assigns the `user` role; the mobile registration form does not accept a role.

Admins see a read-only monitoring dashboard. Admin API routes require a Sanctum token and the `admin` role; regular users continue to use the existing dashboard.

## API endpoints

All routes are prefixed with `/api`. The mobile app uses the authentication, user lookup, profile, pet, business, and admin endpoints below.

| Method | Route | Auth | Payload / behavior |
|---|---|---|---|
| POST | `/login` | No | `{ "username": "...", "password": "..." }`; returns `token`, `token_type`, and safe user fields |
| POST | `/register` | No | `{ "name": "...", "username": "...", "email": "...", "password": "...", "password_confirmation": "..." }`; requires 8+ characters and a symbol, creates an account, and returns a bearer token |
| POST | `/logout` | Sanctum | Revokes the current bearer token |
| GET | `/user` | Sanctum | Returns the authenticated user's `id`, `name`, `username`, `email`, and `role` |
| GET | `/users` | Sanctum | Lists other users' `id`, `name`, and `username` for optional business co-owner selection |
| GET | `/pets` | Sanctum | Lists only the authenticated user's pets |
| POST | `/pets` | Sanctum | `{ "name": "...", "type": "...", "description": "..." }`; creates a pet |
| GET | `/pets/{id}` | Sanctum | Shows an owned pet |
| PUT/PATCH | `/pets/{id}` | Sanctum | `name` and/or `type`; updates an owned pet |
| DELETE | `/pets/{id}` | Sanctum | Deletes an owned pet |
| GET | `/profile` | Sanctum | Returns the user's profile, or `null` if absent |
| POST | `/profile` | Sanctum | Multipart `last_name`, `birth_date`, `bio`, and optional image `photo`; creates the user's only profile |
| PUT/PATCH | `/profile` | Sanctum | Any supplied profile fields and optional replacement image `photo`; response includes an absolute `photo_url` or `null` |
| GET | `/businesses` | Sanctum | Lists the user's business memberships, including active status and owner names |
| POST | `/businesses` | Sanctum | `{ "name": "...", "description": "...", "owner_id": 123 }`; `owner_id` is optional and creates an active membership for that additional owner |
| GET | `/businesses/{id}` | Sanctum | Shows a business associated with the user, including inactive memberships |
| PUT/PATCH | `/businesses/{id}` | Sanctum | Any supplied `name` and/or `description`; requires active membership |
| PATCH | `/businesses/{id}/status` | Sanctum | `{ "active": true }` or `{ "active": false }`; changes only the caller's membership status |
| DELETE | `/businesses/{id}` | Sanctum | Removes the caller's active membership; does not delete a shared business |
| GET | `/admin/stats` | Admin | Returns `totalUsers`, `totalPets`, and `totalBusinesses` |
| GET | `/admin/users` | Admin | Lists all users with `id`, `name`, `email`, and `role` |
| GET | `/admin/pets` | Admin | Lists all pets with `id`, `name`, `type`, `description`, and `owner_name` |
| GET | `/admin/businesses` | Admin | Lists all businesses with `id`, `name`, `description`, and owner names |

Validation errors use HTTP `422` and Laravel's `{ "message": "...", "errors": { ... } }` response format. Unauthenticated requests return `401`; missing or out-of-scope records return `404`.
