import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Footloop",
  description: "Sneakers and sports shoes, UK 6 to 11.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
