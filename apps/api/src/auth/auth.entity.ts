import { Field, ObjectType } from "@nestjs/graphql";
import { ClientEntity } from "../users/client.entity";
import { User } from "../users/user.entity";

@ObjectType()
export class AuthResponse {
  @Field(() => User)
  user!: User;

  @Field()
  access!: string;

  @Field()
  refresh!: string;

  @Field()
  accessToken!: string;

  @Field()
  refreshToken!: string;

  @Field({ nullable: true })
  clientId?: string;

  @Field({ nullable: true })
  sessionId?: string;

  @Field(() => ClientEntity, { nullable: true })
  client?: ClientEntity;
}
