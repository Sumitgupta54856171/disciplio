import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { Bootstrap } from "../common/types.js";
import { BootstrapService } from "./bootstrap.service.js";

@Controller("bootstrap")
@UseGuards(AuthGuard)
export class BootstrapController {
  constructor(private readonly bootstrap: BootstrapService) {}
  @Get()
  get(@Req() request: FastifyRequest): Promise<Bootstrap> { return this.bootstrap.getBootstrap(identity(request).id); }
}
