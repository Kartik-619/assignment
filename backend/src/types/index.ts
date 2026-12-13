export type Role = "USER" | "ADMIN";

export interface JwtPayload {
  userId: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}
