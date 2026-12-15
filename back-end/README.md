# Sell Room backend

Use PHP and Composer from this directory. For a fresh local database, copy `.env.example` to `.env`, configure SQLite or MySQL, and run the following commands.

```sh
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed
php artisan serve
```

The default seeder creates demo accounts in local and testing environments. The staff login is `test@example.com` with password `password`. The demo admin signs in with `admin@example.test` and password `SellRoomDemo2026!`. Rerunning the seeder preserves existing passwords.

The frontend sign-in screen also accepts self-registration for staff. Run `php artisan db:seed --class=AdminSeeder` to create just the local demo admin. To create an admin with private credentials, run `php artisan sell-room:account-create you@example.com --admin`. Accounts can be deactivated with `php artisan sell-room:account-deactivate user@example.test`. The scheduler checks inventory balances against the movement ledger daily.

The default seeder also loads 46 products and 255 opening units from the `FirstEntry` sheet in `SOB-Boutique Stock Database in Jan 2025.xlsx`. Run `php artisan db:seed --class=ProductSeeder` to load the workbook catalog on its own in a local or testing database. The seeder creates the demo admin for the opening receipts and skips product codes already in the database. Costs and selling prices are seeded at `0.00` because the opening costs and selling prices are blank in the workbook. Set selling prices in the admin product screen before using the catalog for paid sales.

To bring in a verified catalog, prepare a UTF-8 CSV with the header below. Use current counted stock and confirmed prices. The command previews by default. Add `--apply` to commit the catalog and its opening movements together. Existing product codes cause the import to stop, so rerunning a completed import cannot duplicate stock. Opening entries appear in Transactions and are excluded from purchase spending.

```csv
code,name,name_km,opening_quantity,unit_cost,selling_price,reorder_point
```

```sh
php artisan sell-room:import-opening-stock verified-catalog.csv admin@example.test
```

## Frontend API

Serve or proxy `/api` on the same origin as Next.js. Fetch `GET /api/csrf-cookie` before signing in. Use the session cookie and send the URL-decoded `XSRF-TOKEN` cookie in the `X-XSRF-TOKEN` header for writes. Read the current cookie before each write because registration, login, and logout rotate the token. Request JSON with `Accept: application/json`.

| Area | Endpoints under `/api` |
| --- | --- |
| Session | `POST /register` with name, email, password, and password_confirmation, `POST /login` with email and password, `GET /me`, `POST /logout` |
| Staff | `GET /dashboard`, `GET /inventory`, `GET /reorder`, `POST /sales`, `GET /sales/{reference}`, `GET /transactions` |
| Admin | `GET /admin/dashboard`, `GET /admin/inventory`, `GET /admin/products`, `POST /admin/products`, `PATCH /admin/products/{id}`, `DELETE /admin/products/{id}` (archive), `POST /admin/stock-in`, `GET /admin/transactions`, `GET /admin/reports` |

The admin inventory includes weighted-average unit cost and stock value calculated from opening stock and receipts. Product name fields are `name` and optional `name_km`. Search matches both names. Product and inventory lists accept `q`, `status` and `page`. Transaction history accepts `q`, `type` (`sale` or `stock_in`), `from`, `to` and `page`. Staff history is limited to their own sales. Reports accept `date` (YYYY-MM-DD) and `month` (YYYY-MM) in Asia/Phnom_Penh. Monetary values are represented as decimal strings.

Sales require `request_key` (UUID) and `items` with `product_id`, `quantity`, and `expected_unit_price`. Stock-in requires `request_key`, `product_id`, `quantity`, and `unit_cost`. Sales also accept an optional `invoice_number`. Both accept an optional `note`. Keep the same request key and payload when retrying after a network error. A new transaction returns 201 and a successful replay returns 200. A 409 means the cart or request changed and needs review.

Use `php artisan test` to run the backend tests. When WebSockets are disabled, refresh through the same authenticated GET endpoints. The backend has post-commit notifications and private-channel authorization for Reverb, which needs its Composer package, a queue worker, and a TLS-enabled Reverb instance before it can be enabled.

<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## About Laravel

Laravel is a web application framework with expressive, elegant syntax. We believe development must be an enjoyable and creative experience to be truly fulfilling. Laravel takes the pain out of development by easing common tasks used in many web projects, such as:

- [Simple, fast routing engine](https://laravel.com/docs/routing).
- [Powerful dependency injection container](https://laravel.com/docs/container).
- Multiple back-ends for [session](https://laravel.com/docs/session) and [cache](https://laravel.com/docs/cache) storage.
- Expressive, intuitive [database ORM](https://laravel.com/docs/eloquent).
- Database agnostic [schema migrations](https://laravel.com/docs/migrations).
- [Robust background job processing](https://laravel.com/docs/queues).
- [Real-time event broadcasting](https://laravel.com/docs/broadcasting).

Laravel is accessible, powerful, and provides tools required for large, robust applications.

## Learning Laravel

Laravel has the most extensive and thorough [documentation](https://laravel.com/docs) and video tutorial library of all modern web application frameworks, making it a breeze to get started with the framework.

In addition, [Laracasts](https://laracasts.com) contains thousands of video tutorials on a range of topics including Laravel, modern PHP, unit testing, and JavaScript. Boost your skills by digging into our comprehensive video library.

You can also watch bite-sized lessons with real-world projects on [Laravel Learn](https://laravel.com/learn), where you will be guided through building a Laravel application from scratch while learning PHP fundamentals.

## Agentic Development

Laravel's predictable structure and conventions make it ideal for AI coding agents like Claude Code, Cursor, and GitHub Copilot. Install [Laravel Boost](https://laravel.com/docs/ai) to supercharge your AI workflow:

```bash
composer require laravel/boost --dev

php artisan boost:install
```

Boost provides your agent 15+ tools and skills that help agents build Laravel applications while following best practices.

## Contributing

Thank you for considering contributing to the Laravel framework! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## Security Vulnerabilities

If you discover a security vulnerability within Laravel, please send an e-mail to Taylor Otwell via [taylor@laravel.com](mailto:taylor@laravel.com). All security vulnerabilities will be promptly addressed.

## License

The Laravel framework is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).
