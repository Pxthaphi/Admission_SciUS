import { LoginView } from "./login-view";

/** /login is the student sign-in; /login?staff shows the staff form instead. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const staff = "staff" in params;
  // key: switching /login <-> /login?staff client-side must remount, otherwise
  // react-hook-form keeps the student field's digits-only onChange on "identifier".
  return <LoginView key={staff ? "staff" : "student"} staff={staff} />;
}
