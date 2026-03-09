import { auth } from "@/app/(auth)/auth";
import { getUserById } from "@/lib/db/queries";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();

  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { userId } = await params;
  const user = (await getUserById(userId)) as any;

  if (!user || !user.image) {
    return new Response("Not Found", { status: 404 });
  }

  try {
    const imageUrl = user.image;

    const response = await fetch(imageUrl, {
      headers: {
        Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
      },
    });

    if (!response.ok) {
      console.error("Blob fetch failed:", response.status, response.statusText);
      return new Response("Failed to fetch image", { status: 502 });
    }

    const arrayBuffer = await response.arrayBuffer();
    const contentType = response.headers.get("Content-Type") || "image/jpeg";

    return new Response(arrayBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Avatar proxy error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}
