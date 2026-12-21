export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://192.168.1.7:3000"
).replace(/\/+$/, "");
