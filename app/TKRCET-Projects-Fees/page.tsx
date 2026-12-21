import type { Metadata } from "next";
import { FeePayment } from "@/components/fees/fee-payment";
import { fees } from "@/lib/fees";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: fees.title,
  description: `Pay your TKRCET project fees to ${site.name} by UPI.`,
  robots: { index: false, follow: false },
};

export default function TkrcetFeesPage() {
  return (
    <section className="relative min-h-[80svh] border-b border-border/60 py-20 lg:py-28">
      <div className="dot-grid absolute inset-x-0 top-0 h-1/2" aria-hidden="true" />
      <div className="container relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <p className="circuit-eyebrow mb-4 justify-center">Payments</p>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-tight md:text-[42px]">
            {fees.title}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Fill in your details, pay with any UPI app, then enter the UTR ID of your payment.
          </p>
        </div>
        <div className="mt-10">
          <FeePayment />
        </div>
      </div>
    </section>
  );
}
