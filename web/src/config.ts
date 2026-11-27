// Single access point for environment variables in the web app (doctor-enforced).
// Next.js inlines NEXT_PUBLIC_* only when accessed literally, so read them here.
export const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000",
};
