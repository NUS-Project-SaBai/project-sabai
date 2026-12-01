# SaBai

A clinic records system: an ASP.NET Core API (`SaBai.API`) with a Nuxt web app
(`SaBai.Web.Nuxt`), backed by Postgres, Qdrant (face search) and RustFS (file
storage). [Aspire](https://aspire.dev) (`SaBai.AppHost`) runs everything
together locally and produces the Docker Compose files for deploying.

## Prerequisites

- [.NET 11 SDK](https://dotnet.microsoft.com/download)
- [Aspire CLI](https://aspire.dev/get-started/install-cli/)
- Node.js 20+ and [pnpm](https://pnpm.io/installation)
- Docker

## Run locally

```bash
pnpm install
pnpm --filter @sabai/sdk build
aspire start
```

The Aspire dashboard opens with links to every service:

| Service           | URL                     |
| ----------------- | ----------------------- |
| Nuxt web app      | http://localhost:3300   |
| Next.js web app   | http://localhost:3000   |
| API               | http://localhost:5250   |

Demo staff accounts are seeded locally: `admin`, `doctor`, `pharmacist` and
`registration`, all with the password `Password1!`.

Run the tests with:

```bash
dotnet test
```

## Deploy

Deployment uses Docker Compose on any host with Docker installed.

1. Generate the Compose files (written to `SaBai.AppHost/aspire-output/`):

   ```bash
   aspire publish
   ```

2. Fill in the secrets in `SaBai.AppHost/aspire-output/.env`. At minimum set
   `API_PORT=8080`, `ADMINPASSWORD`, `POSTGRES_PASSWORD`, `QDRANT_KEY`,
   `RUSTFSACCESSKEY` and `RUSTFSSECRETKEY`. Push notifications stay off unless `PUSHSUBJECT`,
   `PUSHPUBLICKEY` and `PUSHPRIVATEKEY` are set (generate keys with
   `npx web-push generate-vapid-keys`).

3. Build and start everything from the repository root:

   ```bash
   docker compose --project-directory . -f SaBai.AppHost/aspire-output/docker-compose.yaml --env-file SaBai.AppHost/aspire-output/.env up -d --build
   ```

Once running:


