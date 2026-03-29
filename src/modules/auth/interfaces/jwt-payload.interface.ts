export interface JwtPayload {
  sub: string;
  email: string;
  username: string;
}

export interface CurrentUser {
  userId: string;
  email: string;
  username: string;
}
