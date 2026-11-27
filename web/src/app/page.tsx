import { redirect } from "next/navigation";

// The product catalog is the entry point (HU-FE-02 Q-7). A visitor without a
// session is sent on to /login by the route guard of /products.
export default function HomePage() {
  redirect("/products");
}
