// Single access point for environment variables in the API (doctor-enforced).
export const config = {
  port: Number(process.env.PORT ?? 3000),
};
