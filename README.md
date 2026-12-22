# darling-appdb-frontend

The web interface of [Darling AppDB](https://appdb.darlinghq.org), a database of how well macOS software runs in [Darling](https://github.com/darlinghq/darling). It's an Angular application. The API it talks to is served by `darling-appdb-backend`.

## Running it

You need npm and Node.js 22.22.3 or a later 22, 24.15 or a later 24, or 26 or newer.

```sh
npm ci
npm start
```

Open http://localhost:4200/. The application reloads when you change a source file.

The development server forwards `/api` and `/oauth` to a backend at `http://localhost:8484`. The backend's repository isn't public. Without access to it, use the live site's API:

```sh
PROXY_TARGET=https://appdb.darlinghq.org npm start
```

That sends your requests to the live site, so anything you submit is real. Signing in redirects to the live site, so it doesn't complete locally.

## Building

```sh
npx ng build --configuration production
```

The output is in `dist/darling-appdb/browser`.

## Testing

```sh
npm test
npm run lint
```

`npm test` runs the unit tests with [Vitest](https://vitest.dev), and `npm run lint` runs ESLint.

## Contributing

See [Contributing](https://docs.darlinghq.org/contributing/index.html) for how to submit a pull request.
