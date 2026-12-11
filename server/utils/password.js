import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH =
  "$2b$12$KJvN6NvOXAYk2j8xC.0LQe1IqUe3HjVE2avSJ5T2H0n.NBNwGgHpm";

export const hashPassword = (password) =>
  bcrypt.hash(password, SALT_ROUNDS);

export const comparePassword = (password, hashedPassword) =>
  bcrypt.compare(password, hashedPassword);

export const comparePasswordWithDummy = (password, hashedPassword) =>
  comparePassword(password, hashedPassword ?? DUMMY_PASSWORD_HASH);
