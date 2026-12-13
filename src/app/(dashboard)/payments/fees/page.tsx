import FeeLedger from "@/features/finance/FeeLedger";
import PaymentsNav from "@/features/finance/PaymentsNav";

export default function Page() {
  return (
    <>
      <PaymentsNav />
      <FeeLedger />
    </>
  );
}
