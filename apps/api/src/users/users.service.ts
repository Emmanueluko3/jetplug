import { Injectable } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { saveBase64Image } from "../common/utils/base64-upload.util";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  findByEmail(email: string) {
    const normalizedEmail = this.normalizeEmail(email);
    return this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: "insensitive",
        },
      },
    });
  }

  findClientRecord(userId: string, _clientEmail: string, clientKey: string) {
    return this.prisma.client.findUnique({
      where: {
        userId_clientKey: {
          userId,
          clientKey,
        },
      },
    });
  }

  findAuthUserWithClient(email: string, clientKey: string) {
    const normalizedEmail = this.normalizeEmail(email);
    return this.prisma.client.findFirst({
      where: {
        clientKey,
        isActive: true,
        user: {
          email: {
            equals: normalizedEmail,
            mode: "insensitive",
          },
          isActive: true,
        },
      },
      include: {
        user: true,
      },
    });
  }

  findByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  create(input: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    role?: UserRole;
  }) {
    return this.prisma.user.create({ data: input });
  }

  createPhoneCustomer(phone: string) {
    return this.prisma.user.create({
      data: {
        phone,
        phoneNumber: phone,
        isVerified: true,
        role: UserRole.CUSTOMER,
      },
    });
  }

  markPhoneVerified(id: string, phone: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        phone,
        phoneNumber: phone,
        isVerified: true,
      },
    });
  }

  list(args: Prisma.UserFindManyArgs = {}) {
    return this.prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      ...args,
    });
  }

  updateProfile(
    id: string,
    data: {
      firstName?: string;
      lastName?: string;
      phoneNumber?: string;
      profileImageBase64?: string;
    },
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = { ...data };
    
    if (updateData.profileImageBase64) {
      const profileImage = saveBase64Image(updateData.profileImageBase64, "uploads/profiles");
      if (profileImage) {
        updateData.profileImage = profileImage;
      }
    }
    delete updateData.profileImageBase64;

    return this.prisma.user.update({ where: { id }, data: updateData });
  }

  updatePassword(id: string, passwordHash: string) {
    return this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }
}
