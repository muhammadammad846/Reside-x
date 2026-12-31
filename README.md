# ResideX – Property Rental Platform

ResideX is a luxury accommodation and rental platform designed to connect guests, hosts, and administrators in one system. The website allows people to browse premium properties, book stays, manage listings, and monitor platform activity through role-based dashboards. The project is built using Next.js and focuses on a clean user experience, modern property browsing, and a simple demo login flow.

## Project Overview

The application is structured around three main user roles:

- Guest
- Host
- Admin

Each role has its own dashboard and responsibilities. The project simulates a real property marketplace where users interact with the platform according to their needs and permissions.

## Main Purpose of the Website

ResideX acts like a premium rental marketplace for villas, apartments, retreats, and high-end stays. Guests can search properties, filter by price or type, and book travel accommodations. Hosts can list properties and track their bookings and earnings. Admins can manage users, monitor platform performance, and oversee all activity from one central dashboard.

## How the Website Works

### 1. Landing page
The homepage introduces the brand and gives users a clear path to sign in, register, or explore the service. It presents ResideX as a luxury rental marketplace that offers premium property experiences.

### 2. Registration page
The registration page allows a new user to create an account and select a role. Users can choose between Guest and Host. After registration, they are redirected to the corresponding dashboard.

### 3. Login system
Registration and login use the app's API routes, password hashing, and a signed authentication cookie. Repeated wrong passwords are blocked for up to 15 minutes, and changing a password signs out other devices.

### 4. Role-based dashboards
The API checks the authenticated user's role before allowing access to protected operations and dashboards. Guest, host, and admin data is stored in a local SQLite database.

## User Roles and Their Functions

### Guest Role
Guests are end users who want to rent properties. Their dashboard allows them to:

- search for properties by name or location
- filter properties by type and budget
- view property details such as price, bedrooms, bathrooms, and guest capacity
- check if a property is available before booking
- send booking requests for the host to accept
- view their bookings and booking history
- manage saved or favorite properties
- update their personal profile information

The guest dashboard is designed for a renter who wants a simple and convenient experience when exploring and booking luxury stays.

### Host Role
Hosts are property owners or managers who want to list their homes and earn revenue. Their dashboard allows them to:

- add new properties to the platform
- edit property details such as title, price, location, and capacity
- pause or activate listings
- delete old or unavailable properties
- track total bookings and occupancy
- monitor earnings from listed properties
- view average property ratings and performance
- manage bookings received from guests

The host dashboard helps owners run and monitor their property listings in an efficient, business-focused way.

### Admin Role
Admins oversee the complete platform. Their dashboard allows them to:

- view overall platform metrics and key numbers
- see total hosts, guests, bookings, and revenue
- manage host accounts by activating or suspending them
- remove or manage guest records
- monitor platform activity and suspicious actions
- review listing and booking trends
- see a summary of payouts and platform performance

The admin dashboard is used to maintain quality, security, and control over the entire marketplace.

## Key Features of the Project

- a shareable page for every property, with an availability calendar
- a host calendar for blocking dates
- photo uploads with a gallery on each property page
- admin charts for bookings by month, revenue by city and booking status
- "i" buttons on tabs, titles and cards that explain each feature (text in `lib/infoContent.js`)
- modern landing page for a luxury property marketplace
- role-based login and registration flow
- guest property browsing and booking interface
- host property management dashboard
- admin analytics dashboard
- responsive and premium dark UI design
- rich use of cards, tables, tabs, and property layouts
- API routes for authentication, properties, bookings, favorites, reviews, and admin operations

## Stack

This project is built using:

- Next.js
- React
- JavaScript
- SQLite, built into Node.js, for data storage
- JWT authentication with HTTP-only cookies
- bcrypt password hashing
- CSS styling with custom design patterns

## Run on Your Computer

You need Node.js 22.13 or newer.

**Windows:** double-click `start-residex.bat`.

**Any system:**

```bash
npm ci
npm run setup
npm run build
npm start
```

Then open http://localhost:3000. `npm run setup` creates `.env.local` with a random secret and turns on demo mode. While you are changing code, use `npm run dev` instead of the last two commands.

### Demo accounts

Only available while `SEED_DEMO_DATA=true`:

- Guest: guest@residex.com / guest123
- Host: host@residex.com / host123
- Admin: admin@residex.com / admin123

## Tests

```bash
npm run build
npm test
```

The tests start the app with a temporary database, so your own data is not touched.

## Put It Online

ResideX keeps its data in one SQLite file, with uploaded photos in an `uploads` folder beside it, so it needs a server with a permanent disk, such as a VPS. It will lose data on serverless hosts such as Vercel or Netlify. Run one copy of the app.

1. Copy the project to the server **without** `data/` and `.env.local`, then run `npm ci`.
2. Copy `.env.example` to `.env.local` and fill it in:
   - `JWT_SECRET`: a new random value. The app will not start without it.
   - `SEED_DEMO_DATA=false`
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your first admin account.
   - `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL`: needed before you build.
   - `DATABASE_PATH`: a folder that survives updates, for example `/var/lib/residex/residex.sqlite`.
3. Run `npm run build`, then keep `npm start -- -H 127.0.0.1` running with a process manager such as systemd or pm2.
4. Put a web server with HTTPS in front. Sign-in needs HTTPS on a real domain. For nginx:

   ```nginx
   location / {
     proxy_pass http://127.0.0.1:3000;
     proxy_set_header Host $host;
     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
     proxy_set_header X-Forwarded-Proto $scheme;
     client_max_body_size 6m;
   }
   ```

5. Sign in as admin, then remove `ADMIN_PASSWORD` from `.env.local`.
6. Have a lawyer review `app/terms/page.js` and `app/privacy/page.js`. They are starter texts.

**Health check:** `GET /api/health` returns `{"ok":true}`.

**Backups:** with the `sqlite3` tool installed, run this daily and keep the copies on another machine:

```bash
sqlite3 /var/lib/residex/residex.sqlite ".backup '/backups/residex.sqlite'"
cp -r /var/lib/residex/uploads /backups/
```

## Not Included Yet

- Online payments. Earnings and commission are calculated, not collected.
- Email: no password reset, email verification or booking notifications.
