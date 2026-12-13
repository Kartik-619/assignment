import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export type RepositoryMode = "memory" | "prisma";

function parseRepositoryMode(value: string | undefined): RepositoryMode {
  return value === "memory" ? "memory" : "prisma";
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: required("JWT_SECRET", "dev-secret-change-me"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",
  repositoryMode: parseRepositoryMode(process.env.REPOSITORY_MODE),
  adminName: process.env.ADMIN_NAME ?? "Admin",
  adminEmail: (process.env.ADMIN_EMAIL ?? "admin@example.com").toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? "AdminPassword123!",
};

export function validateServerEnv(): void {
  if (!env.databaseUrl) {
    throw new Error(
      "Missing required environment variable: DATABASE_URL. Set it in backend/.env before starting the server."
    );
  }
  if (!process.env.JWT_SECRET) {
    throw new Error("Missing required environment variable: JWT_SECRET. Set it in backend/.env before starting the server.");
  }
}
