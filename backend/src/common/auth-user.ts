export type Role = 'passenger' | 'driver' | 'manager' | 'admin';

/** The logged-in user attached to the request by JwtAuthGuard. */
export type AuthUser = {
  id: number;
  role: Role;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
};
