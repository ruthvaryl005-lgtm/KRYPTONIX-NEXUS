import { requireUser } from "@/lib/auth/require-user";
import { NextResponse } from "next/server";
import { setOrderCheckoutRequest } from "@/lib/pos-store";

function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith("7") || digits.startsWith("1")) && digits.length === 9) {
    return `254${digits}`;
  }
  return null;
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Payments disabled pending secure callback verification.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  try {
    const { orderId, phone, amountKes } = await req.json();
    const partyA = normalizeKenyanPhone(String(phone ?? ""));
    const amount = Math.round(Number(amountKes));

    if (!orderId || !partyA || !Number.isFinite(amount) || amount < 1) {
      return NextResponse.json(
        { error: "Valid orderId, Kenyan phone (254...), and KES amount are required." },
        { status: 400 }
      );
    }

    const baseUrl =
      process.env.MPESA_ENV === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke";

    const key = process.env.MPESA_CONSUMER_KEY;
    const secret = process.env.MPESA_CONSUMER_SECRET;
    const shortcode = process.env.MPESA_SHORTCODE;
    const passkey = process.env.MPESA_PASSKEY;
    const callbackUrl = process.env.MPESA_CALLBACK_URL;

    if (!key || !secret || !shortcode || !passkey || !callbackUrl) {
      return NextResponse.json(
        { error: "M-Pesa server env vars are not configured yet." },
        { status: 500 }
      );
    }

    const auth = Buffer.from(`${key}:${secret}`).toString("base64");
    const tokenRes = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      { headers: { Authorization: `Basic ${auth}` }, cache: "no-store" }
    );
    if (!tokenRes.ok) {
      return NextResponse.json({ error: "Daraja OAuth failed." }, { status: 502 });
    }
    const { access_token } = await tokenRes.json();

    const timestamp = new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, "")
      .slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

    const stkRes = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: amount,
        PartyA: partyA,
        PartyB: shortcode,
        PhoneNumber: partyA,
        CallBackURL: callbackUrl,
        AccountReference: String(orderId).slice(0, 12),
        TransactionDesc: `KRYPTONIX ${orderId}`.slice(0, 13),
      }),
    });

    const data = await stkRes.json();
    if (!stkRes.ok || data.ResponseCode !== "0") {
      return NextResponse.json(
        { error: data.errorMessage || data.ResponseDescription || "STK Push rejected." },
        { status: 502 }
      );
    }

    setOrderCheckoutRequest(String(orderId), String(data.CheckoutRequestID));

    return NextResponse.json({
      status: "PENDING",
      checkoutRequestId: data.CheckoutRequestID,
      customerMessage: data.CustomerMessage,
    });
  } catch {
    return NextResponse.json({ error: "Checkout request failed." }, { status: 500 });
  }
}
