import type { Metadata } from "next";
import { VerifyCheck } from "@/components/verify/verify-check";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Verify a Certificate",
  description: `Check that an internship certificate or offer letter from ${site.name} is genuine. Enter the document ID or scan its QR code.`,
};

export default function VerifyPage() {
  return (
    <section className="relative min-h-[80svh] border-b border-border/60 py-20 lg:py-28">
      <div className="dot-grid absolute inset-x-0 top-0 h-1/2" aria-hidden="true" />
      <div className="container relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <p className="circuit-eyebrow mb-4 justify-center">Verify</p>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-tight md:text-[42px]">
            Verify a certificate or offer letter
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Enter the ID printed on the document, or scan its QR code. You will see who it was
            issued to and its security code.
          </p>
        </div>
        <div className="mt-10">
          <VerifyCheck />
        </div>
      </div>
    </section>
  );
}
