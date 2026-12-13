import { NextResponse } from "next/server";
import { getWeatherBySlug } from "@/lib/weather/service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(_request: Request, props: { params: Promise<{ kab: string }> }) {
  const params = await props.params;
  const forecast = await getWeatherBySlug(params.kab);
  if (!forecast) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(forecast);
}
