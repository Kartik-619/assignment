import { Container } from "../../src/container/container";
import { createApp } from "../../src/app";
import { seedAdminUser } from "../../src/utils/seedAdmin";

export const TEST_ADMIN = {
  name: "Admin",
  email: "admin@example.com",
  password: "AdminPassword123!",
};

export async function createTestContext() {
  const container = new Container();
  const app = createApp(container);
  await seedAdminUser(container.userRepository, TEST_ADMIN);
  return { container, app };
}
