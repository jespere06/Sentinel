export async function GET() {
  return new Response("GitHub App webhook placeholder", { status: 200 });
}

export async function POST() {
  return new Response(null, { status: 204 });
}
