import { Controller, Get, Header, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOperation,
  ApiOkResponse,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger';
import type { Request } from 'express';
import { ResEx } from '../../swagger/response-examples.js';
import { UserResponseDto } from '../user/dto/user-response.dto.js';
import { SessionAuthService } from './session-auth/session-auth.service.js';

const trueValue = { type: 'boolean', enum: [true] };
const falseValue = { type: 'boolean', enum: [false] };
const userSchema = { $ref: getSchemaPath(UserResponseDto) };
const nullUser: SchemaObject = { type: 'object', nullable: true, enum: [null] };
const sessionDescription =
  'Missing, invalid, or expired sessions return HTTP 200 with authenticated set to false.';
const noStoreHeaders = {
  'Cache-Control': { schema: { type: 'string', enum: ['no-store'] } },
};
const errorSchema = {
  type: 'object',
  required: [
    'success',
    'statusCode',
    'message',
    'error',
    'requestId',
    'timestamp',
    'path',
  ],
  properties: {
    success: falseValue,
    statusCode: { type: 'integer' },
    message: { type: 'string' },
    error: { type: 'string' },
    requestId: { type: 'string' },
    timestamp: { type: 'string', format: 'date-time' },
    path: { type: 'string', description: 'Request path without query string' },
  },
};

const tooManyRequests = {
  description: 'Request rate limit exceeded.',
  headers: {
    'Retry-After': {
      description: 'Seconds until another request can be made.',
      schema: { type: 'integer' },
    },
  },
};
const lookupFailureDescription =
  'The session lookup failed. Production masks the error details.';

@ApiTags('Auth')
@ApiExtraModels(UserResponseDto)
@ApiSecurity({})
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly sessions: SessionAuthService) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Read the current user',
    operationId: 'auth_get_me',
  })
  @ApiTooManyRequestsResponse({
    ...tooManyRequests,
    schema: {
      ...errorSchema,
      example: { ...ResEx.error.tooManyRequests, path: '/api/v1/auth/me' },
    },
  })
  @ApiServiceUnavailableResponse({
    description: lookupFailureDescription,
    schema: {
      ...errorSchema,
      example: { ...ResEx.error.sessionUnavailable, path: '/api/v1/auth/me' },
    },
  })
  @ApiOkResponse({
    description: sessionDescription,
    headers: noStoreHeaders,
    content: {
      'application/json': {
        schema: {
          oneOf: [
            {
              type: 'object',
              additionalProperties: false,
              required: ['success', 'authenticated', 'user'],
              properties: {
                success: trueValue,
                authenticated: trueValue,
                user: userSchema,
              },
            },
            {
              type: 'object',
              additionalProperties: false,
              required: ['success', 'authenticated', 'message', 'user'],
              properties: {
                success: falseValue,
                authenticated: falseValue,
                message: { type: 'string', enum: ['Not authenticated'] },
                user: nullUser,
              },
            },
          ],
        },
        examples: {
          authenticated: { value: ResEx.auth.me },
          unauthenticated: { value: ResEx.auth.meUnauthenticated },
        },
      },
    },
  })
  async getCurrentUser(@Req() request: Request): Promise<{
    success: boolean;
    authenticated: boolean;
    user: UserResponseDto | null;
    message?: string;
  }> {
    const currentUser = await this.sessions.resolveAuthenticatedUser(request);
    if (!currentUser) {
      return {
        success: false,
        authenticated: false,
        message: 'Not authenticated',
        user: null,
      };
    }
    return {
      success: true,
      authenticated: true,
      user: UserResponseDto.fromUser(currentUser),
    };
  }

  @Get('session')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Read the current session expiry',
    operationId: 'auth_get_session',
  })
  @ApiTooManyRequestsResponse({
    ...tooManyRequests,
    schema: {
      ...errorSchema,
      example: { ...ResEx.error.tooManyRequests, path: '/api/v1/auth/session' },
    },
  })
  @ApiServiceUnavailableResponse({
    description: lookupFailureDescription,
    schema: {
      ...errorSchema,
      example: {
        ...ResEx.error.sessionUnavailable,
        path: '/api/v1/auth/session',
      },
    },
  })
  @ApiOkResponse({
    description: sessionDescription,
    headers: noStoreHeaders,
    content: {
      'application/json': {
        schema: {
          oneOf: [
            {
              type: 'object',
              additionalProperties: false,
              required: ['success', 'authenticated', 'user', 'session'],
              properties: {
                success: trueValue,
                authenticated: trueValue,
                user: userSchema,
                session: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['expiresAt'],
                  properties: {
                    expiresAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
            {
              type: 'object',
              additionalProperties: false,
              required: ['success', 'authenticated'],
              properties: {
                success: falseValue,
                authenticated: falseValue,
              },
            },
          ],
        },
        examples: {
          authenticated: { value: ResEx.auth.session },
          unauthenticated: { value: ResEx.auth.sessionUnauthenticated },
        },
      },
    },
  })
  async getSession(@Req() request: Request) {
    const context = await this.sessions.resolveSessionContext(request);
    if (!context) return { success: false, authenticated: false };

    return {
      success: true,
      authenticated: true,
      user: UserResponseDto.fromUser(context.user),
      session: context.session,
    };
  }

  @Get('check')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Check whether a session is valid',
    operationId: 'auth_check',
  })
  @ApiTooManyRequestsResponse({
    ...tooManyRequests,
    schema: { ...errorSchema, example: ResEx.error.tooManyRequests },
  })
  @ApiServiceUnavailableResponse({
    description: lookupFailureDescription,
    schema: { ...errorSchema, example: ResEx.error.sessionUnavailable },
  })
  @ApiOkResponse({
    description: sessionDescription,
    headers: noStoreHeaders,
    content: {
      'application/json': {
        schema: {
          oneOf: [
            {
              type: 'object',
              additionalProperties: false,
              required: ['authenticated', 'user'],
              properties: { authenticated: trueValue, user: userSchema },
            },
            {
              type: 'object',
              additionalProperties: false,
              required: ['authenticated', 'user'],
              properties: { authenticated: falseValue, user: nullUser },
            },
          ],
        },
        examples: {
          authenticated: { value: ResEx.auth.check },
          unauthenticated: { value: ResEx.auth.checkUnauthenticated },
        },
      },
    },
  })
  async checkAuth(@Req() request: Request) {
    const user = await this.sessions.resolveAuthenticatedUser(request);
    return {
      authenticated: Boolean(user),
      user: user ? UserResponseDto.fromUser(user) : null,
    };
  }
}
