import { Router } from "express";
import type { AuthController } from "../controllers/AuthController";
import { validateBody } from "../middleware/validate";
import { loginSchema, registerSchema } from "../validators/authValidators";

export function createAuthRoutes(authController: AuthController): Router {
  const router = Router();
  router.post("/register", validateBody(registerSchema), authController.register);
  router.post("/login", validateBody(loginSchema), authController.login);
  return router;
}
