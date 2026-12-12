import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { SmallWindow } from "@/components/window/SmallWindow";

const description =
  "A calm, painted view through a small window. The sky, light and weather outside follow your real local time and weather.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Small Window" },
      { name: "description", content: description },
      { property: "og:title", content: "Small Window" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  // The view depends on the visitor's clock, place and screen, so it is drawn in the browser only.
  return (
    <ClientOnly fallback={<main className="fixed inset-0 bg-background" />}>
      <SmallWindow />
    </ClientOnly>
  );
}
