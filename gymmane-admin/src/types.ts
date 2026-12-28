export type UserRole = 'admin' | 'member';

export interface Member {
  id: string;
  phone: string;
  name: string;
  role: UserRole;
  is_active: number;
  membership_plan: string | null;
  membership_expires_at: string | null;
  created_at: string;
}

export type StatusFilter = 'all' | 'active' | 'inactive';

export interface LoginResponse {
  token: string;
  user: Member;
}

export interface MembersResponse {
  members: Member[];
}

export interface MemberResponse {
  member: Member;
}

export interface CheckInResponse {
  attendance: {
    id: string;
    user_id: string;
    checked_in_at: string;
  };
}

export interface CreateMemberPayload {
  name: string;
  phone: string;
  password: string;
  membership_plan?: string | null;
  membership_expires_at?: string | null;
}

export interface UpdateMemberPayload {
  name?: string;
  phone?: string;
  password?: string;
  is_active?: 0 | 1;
  membership_plan?: string | null;
  membership_expires_at?: string | null;
}
