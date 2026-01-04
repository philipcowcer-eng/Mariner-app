import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function Home() {
  const userId = await getSessionUserId();

  if (userId) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}
