import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type RegisterRequest = components['schemas']['RegisterDto'];
export type RegisterResponse = components['schemas']['RegisterResponseDto'];
export type VerifyResponse = components['schemas']['VerifyResponseDto'];
export type ResendResponse = components['schemas']['ResendResponseDto'];
export type OkResponse = components['schemas']['OkResponseDto'];
export type LoginRequest = components['schemas']['LoginDto'];
export type ForgotPasswordResponse = components['schemas']['ResendResponseDto'];
export type ResetPasswordRequest = components['schemas']['ResetPasswordDto'];

export type AuthPayload = components['schemas']['AuthResponseDto'];
export type AuthUser = components['schemas']['AuthUserDto'];

export function register(body: RegisterRequest): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/api/auth/register', { method: 'POST', body });
}

export function verifyEmail(token: string): Promise<VerifyResponse> {
  return apiRequest<VerifyResponse>('/api/auth/verify', { method: 'POST', body: { token } });
}

export function resendVerification(email: string): Promise<ResendResponse> {
  return apiRequest<ResendResponse>('/api/auth/resend', { method: 'POST', body: { email } });
}

export function loginRequest(body: LoginRequest): Promise<AuthPayload> {
  return apiRequest<AuthPayload>('/api/auth/login', { method: 'POST', body });
}

export function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export function resetPassword(body: ResetPasswordRequest): Promise<OkResponse> {
  return apiRequest<OkResponse>('/api/auth/reset-password', { method: 'POST', body });
}

export function logoutRequest(): Promise<OkResponse> {
  return apiRequest<OkResponse>('/api/auth/logout', { method: 'POST' });
}
