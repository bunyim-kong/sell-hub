# Sell Room frontend

Start Laravel from the sibling `back-end` directory. The [backend setup](../back-end/README.md) covers migrations and account provisioning.

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. Next.js forwards same-origin `/api` requests to Laravel at `http://127.0.0.1:8000`. Set `SELL_ROOM_BACKEND_URL` before starting a dev server or building for a different backend address. Keep the browser on the Next.js origin for session authentication and CSRF cookies.

Use **Register a staff account** on the sign-in screen to create a staff account and start a session. Admin accounts are provisioned from Laravel and sign in with email and password to open the admin dashboard. Staff can view stock, record sales, and review their transactions. Admins also manage products, receive stock, and view shop-wide balances, transaction history, and reports.

Run `npm run lint` and `npm run build` to verify the frontend.
