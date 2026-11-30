import { z } from "zod";

export const ROLE_VALUES = [
  "Super Admin",
  "Student",
  "Instructor",
  "Registrar",
  "Department Head",
  "Finance Officer",
  "Distance Education Coordinator"
] as const;

export const roleSchema = z.enum(ROLE_VALUES);

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(4, "Password must be at least 4 characters"),
  role: roleSchema
});

export const studentSchema = z.object({
  name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Temporary password must be at least 8 characters"),
  program: z.string().min(1, "Select a program")
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: roleSchema
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address")
});

export type LoginInput = z.infer<typeof loginSchema>;
export type NewStudentInput = z.infer<typeof studentSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
