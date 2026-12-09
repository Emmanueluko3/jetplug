import { PrismaClient, UserRole } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import * as bcrypt from "bcryptjs";
import * as dotenv from "dotenv";

dotenv.config();

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://jetplug:jetplug@localhost:5433/jetplug?schema=public";
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash("JetPlug123!", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@jetplug.ca" },
    update: {},
    create: {
      email: "admin@jetplug.ca",
      firstName: "JetPlug",
      lastName: "Admin",
      passwordHash,
      role: UserRole.ADMIN,
      isVerified: true
    }
  });

  await prisma.client.upsert({
    where: {
      userId_clientKey: {
        userId: admin.id,
        clientKey: "web"
      }
    },
    update: {
      clientEmail: null,
      name: null,
      isActive: true
    },
    create: {
      userId: admin.id,
      clientKey: "web",
      clientEmail: null,
      name: null,
      isActive: true
    }
  });

  const driver = await prisma.user.upsert({
    where: { email: "driver@jetplug.ca" },
    update: {},
    create: {
      email: "driver@jetplug.ca",
      firstName: "Mobile",
      lastName: "Driver",
      passwordHash,
      role: UserRole.DRIVER,
      isVerified: true
    }
  });

  await prisma.driverProfile.upsert({
    where: { userId: driver.id },
    update: {},
    create: {
      userId: driver.id,
      truckName: "JetPlug Truck 1",
      plateNumber: "JP-001"
    }
  });

  await prisma.client.upsert({
    where: {
      userId_clientKey: {
        userId: driver.id,
        clientKey: "web"
      }
    },
    update: {
      clientEmail: null,
      name: null,
      isActive: false
    },
    create: {
      userId: driver.id,
      clientKey: "web",
      clientEmail: null,
      name: null,
      isActive: false
    }
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@jetplug.ca" },
    update: {},
    create: {
      email: "customer@jetplug.ca",
      firstName: "Existing",
      lastName: "Customer",
      passwordHash,
      role: UserRole.CUSTOMER,
      isVerified: true
    }
  });

  await prisma.client.deleteMany({
    where: {
      userId: customer.id,
      clientKey: "web"
    }
  });

  await prisma.pricingPlan.createMany({
    skipDuplicates: true,
    data: [
      {
        key: "visitor",
        name: "VISITOR",
        description: "Electric vehicle owners seeking a quick charging solution",
        priceLabel: "Pay as you go",
        sortOrder: 1,
        features: [
          "Price per 20 min charge (max 25kWh) with membership $32",
          "Price per 20 min charge (max 25kWh) without membership $40",
          "Emergency charge (max 50kWh) $200"
        ]
      },
      {
        key: "membership",
        name: "Membership",
        description: "Electric vehicle owners seeking a recurring charging solution",
        priceLabel: "Membership",
        sortOrder: 2,
        features: [
          "All features of the VISITOR plan",
          "Extended charging time per session",
          "Priority customer support"
        ]
      },
      {
        key: "tailored",
        name: "Tailored Plan",
        description: "Hotels, event centers, fleets, dealerships, businesses, events, etc.",
        priceLabel: "Custom",
        sortOrder: 3,
        features: [
          "Corporate price list",
          "Tailored commercial plans available, invoiced monthly",
          "No membership for corporate clients $0"
        ]
      }
    ]
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
