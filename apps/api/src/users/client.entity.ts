import { Field, ObjectType } from "@nestjs/graphql";

@ObjectType("Client")
export class ClientEntity {
  @Field()
  id!: string;

  @Field()
  userId!: string;

  @Field()
  clientKey!: string;

  // Discrepancy: schema.prisma defines clientEmail and name as String? (nullable),
  // so legacy/backfilled NULL rows fail GraphQL non-null validation at runtime.
  @Field()
  clientEmail!: string;

  @Field()
  name!: string;

  @Field()
  isActive!: boolean;

  @Field({ nullable: true })
  lastLoginAt?: Date;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
