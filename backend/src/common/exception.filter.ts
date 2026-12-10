import { Catch, HttpException, HttpStatus, type ExceptionFilter } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";

@Catch()
export class ConsistentExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: Parameters<ExceptionFilter["catch"]>[1]): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const response = http.getResponse<FastifyReply>();
    const prismaCode = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : null;
    const status = error instanceof HttpException
      ? error.getStatus()
      : prismaCode === "P2025"
        ? HttpStatus.NOT_FOUND
        : prismaCode === "P2002" || prismaCode === "P2034"
          ? HttpStatus.CONFLICT
          : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = error instanceof HttpException
      ? error.getResponse()
      : prismaCode === "P2025"
        ? "The requested record was not found."
        : prismaCode === "P2002" || prismaCode === "P2034"
          ? "The request conflicts with an existing or concurrent record; retry with the same idempotency key where applicable."
          : null;
    const rawMessage = typeof exceptionResponse === "string"
      ? exceptionResponse
      : exceptionResponse && typeof exceptionResponse === "object" && "message" in exceptionResponse
        ? (exceptionResponse as { message: unknown }).message
        : null;
    const validationDetails = Array.isArray(rawMessage) ? rawMessage : undefined;
    const message = typeof rawMessage === "string"
      ? rawMessage
      : validationDetails
        ? "Request validation failed."
        : status >= 500
          ? "The request could not be completed."
          : "The request is invalid.";
    const code = typeof exceptionResponse === "object" && exceptionResponse && "error" in exceptionResponse && typeof (exceptionResponse as { error?: unknown }).error === "string"
      ? String((exceptionResponse as { error: string }).error).replace(/\s+/g, "_").toUpperCase()
      : HttpStatus[status]?.replace(/\s+/g, "_").toUpperCase() || "REQUEST_ERROR";
    if (status >= 500) console.error(`[${request.id}] Request failed`, error);
    void response.status(status).send({ statusCode: status, error: { code, message, ...(validationDetails ? { details: validationDetails } : {}) }, requestId: request.id });
  }
}
