import { DemoSignIn } from "./_components/DemoSignIn";

/** `/demo-sign-in?token=…`: development and screen tests only (see be-nucleus/src/auth/demoSignIn.ts). */
export default async function DemoSignInRoute({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <DemoSignIn token={typeof token === "string" && token ? token : null} />;
}
