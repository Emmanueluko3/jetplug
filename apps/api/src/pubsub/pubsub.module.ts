import { Global, Module } from "@nestjs/common";
import { PubSubService, RedisService } from "./pubsub.service";

@Global()
@Module({
  providers: [PubSubService, RedisService],
  exports: [PubSubService, RedisService],
})
export class PubSubModule {}
