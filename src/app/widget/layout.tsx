// Minimal layout for the iframe-embedded widget.
// No nav, no extra chrome — just the page content centered on the canvas.
export default function WidgetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
