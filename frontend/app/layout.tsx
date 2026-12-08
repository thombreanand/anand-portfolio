import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Anand Thombre | Developer Portfolio",
  description:
    "Portfolio of Anand Thombre — Information Technology graduate, developer, and open-to-freelance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
