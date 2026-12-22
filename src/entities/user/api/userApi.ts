import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';
import type { User } from '../model/types';

export type UserResponse = components['schemas']['UserResponseDto'];
export type UpdateProfileRequest = components['schemas']['UpdateProfileDto'];
export type ChangePasswordRequest = components['schemas']['ChangePasswordDto'];
export type PasswordChangedResponse = components['schemas']['PasswordChangedResponseDto'];

export interface GetMeOptions {
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
}

export function getMe(options: GetMeOptions = {}): Promise<UserResponse> {
  return apiRequest<UserResponse>('/api/users/me', {
    method: 'GET',
    signal: options.signal,
    skipAuthRefresh: options.skipAuthRefresh,
  });
}

export function updateMe(body: UpdateProfileRequest): Promise<UserResponse> {
  return apiRequest<UserResponse>('/api/users/me', { method: 'PATCH', body });
}

export function changePassword(body: ChangePasswordRequest): Promise<PasswordChangedResponse> {
  return apiRequest<PasswordChangedResponse>('/api/users/me/password', {
    method: 'POST',
    body,
  });
}

export type { User };
