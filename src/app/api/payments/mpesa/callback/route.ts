import { NextResponse } from "next/server";
import {
  markOrderFailedByCheckoutId,
  markOrderPaidByCheckoutId,
} from "@/lib/pos-store";

export async function POST(req: Request) {
  // Fail closed until provider callback authenticity can be verified.
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ ResultCode: 1, ResultDesc: 'Callback disabled pending verification' }, { status: 503 });
  try {
    const payload = await req.json();
    const stkCallback = payload?.Body?.stkCallback;

    if (!stkCallback?.CheckoutRequestID) {
      return NextResponse.json(
        { ResultCode: 1, ResultDesc: "Invalid payload" },
        { status: 400 }
      );
    }

    const checkoutRequestId = String(stkCallback.CheckoutRequestID);
    const resultCode = Number(stkCallback.ResultCode);

    if (resultCode === 0) {
      markOrderPaidByCheckoutId(checkoutRequestId);
    } else {
      markOrderFailedByCheckoutId(checkoutRequestId);
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch {
    return NextResponse.json(
      { ResultCode: 1, ResultDesc: "Callback error" },
      { status: 500 }
    );
  }
}
