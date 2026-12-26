import type { Metadata } from "next";
import { HomeLink, WorkLinks } from "@/components/errors/actions";
import { ErrorPage } from "@/components/errors/ErrorPage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <ErrorPage
      kind="404"
      actions={
        <>
          <HomeLink primary />
          <WorkLinks />
        </>
      }
    />
  );
}
